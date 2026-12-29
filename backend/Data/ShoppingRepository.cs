using System.Data;
using EkartApi.Models;
using Microsoft.Data.SqlClient;
using Microsoft.Extensions.Caching.Memory;

namespace EkartApi.Data;

public class ShoppingRepository
{
    private const string ProductsCacheKey = "products:all";
    private const string DashboardCacheKey = "dashboard:summary";
    private static readonly TimeSpan CacheTtl = TimeSpan.FromSeconds(30);

    private static readonly HashSet<string> ValidOrderStatuses = new(StringComparer.OrdinalIgnoreCase)
    {
        "Confirmed", "Packed", "Shipped", "Delivered", "Cancelled"
    };

    private readonly string _connectionString;
    private readonly IMemoryCache _cache;

    public ShoppingRepository(IConfiguration configuration, IMemoryCache cache)
    {
        _connectionString = configuration.GetConnectionString("ShoppingDB")
            ?? throw new InvalidOperationException("Connection string 'ShoppingDB' not found.");
        _cache = cache;
    }

    private SqlConnection CreateConnection() => new(_connectionString);

    private void InvalidateCache()
    {
        _cache.Remove(ProductsCacheKey);
        _cache.Remove(DashboardCacheKey);
    }

    private const string ProductSelect = """
        p.Id, p.Name, p.Category, p.Brand, p.Price, p.OriginalPrice, p.Rating,
        p.ReviewCount, p.Stock, p.ImageUrl, p.Description, p.IsFeatured,
        p.SellerId, u.FullName
        """;

    private static Product ReadProduct(SqlDataReader reader) => new()
    {
        Id = reader.GetInt32(0),
        Name = reader.GetString(1),
        Category = reader.GetString(2),
        Brand = reader.GetString(3),
        Price = reader.GetDecimal(4),
        OriginalPrice = reader.IsDBNull(5) ? null : reader.GetDecimal(5),
        Rating = reader.GetDecimal(6),
        ReviewCount = reader.GetInt32(7),
        Stock = reader.GetInt32(8),
        ImageUrl = reader.IsDBNull(9) ? null : reader.GetString(9),
        Description = reader.IsDBNull(10) ? null : reader.GetString(10),
        IsFeatured = reader.GetBoolean(11),
        SellerId = reader.IsDBNull(12) ? null : reader.GetInt32(12),
        SellerName = reader.IsDBNull(13) ? null : reader.GetString(13)
    };

    private static void BindProductParams(SqlCommand cmd, ProductRequest req)
    {
        var category = string.IsNullOrWhiteSpace(req.Category) ? "Accessories" : req.Category.Trim();
        var brand = string.IsNullOrWhiteSpace(req.Brand) ? "Ekart" : req.Brand.Trim();

        cmd.Parameters.Add("@Name", SqlDbType.NVarChar, 100).Value = req.Name.Trim();
        cmd.Parameters.Add("@Category", SqlDbType.NVarChar, 50).Value = category;
        cmd.Parameters.Add("@Brand", SqlDbType.NVarChar, 60).Value = brand;

        var priceParam = cmd.Parameters.Add("@Price", SqlDbType.Decimal);
        priceParam.Precision = 10;
        priceParam.Scale = 2;
        priceParam.Value = req.Price;

        var origParam = cmd.Parameters.Add("@OriginalPrice", SqlDbType.Decimal);
        origParam.Precision = 10;
        origParam.Scale = 2;
        origParam.Value = req.OriginalPrice.HasValue ? req.OriginalPrice.Value : DBNull.Value;

        var ratingParam = cmd.Parameters.Add("@Rating", SqlDbType.Decimal);
        ratingParam.Precision = 2;
        ratingParam.Scale = 1;
        ratingParam.Value = Math.Clamp(req.Rating, 0m, 5m);

        cmd.Parameters.Add("@ReviewCount", SqlDbType.Int).Value = Math.Max(0, req.ReviewCount);
        cmd.Parameters.Add("@Stock", SqlDbType.Int).Value = req.Stock;
        cmd.Parameters.Add("@ImageUrl", SqlDbType.NVarChar, 300).Value =
            string.IsNullOrWhiteSpace(req.ImageUrl) ? DBNull.Value : req.ImageUrl.Trim();
        cmd.Parameters.Add("@Description", SqlDbType.NVarChar, 500).Value =
            string.IsNullOrWhiteSpace(req.Description) ? DBNull.Value : req.Description.Trim();
        cmd.Parameters.Add("@IsFeatured", SqlDbType.Bit).Value = req.IsFeatured;
    }

    // ---------------- Dashboard (Admin) ----------------

    public async Task<DashboardSummary> GetDashboardAsync()
    {
        if (_cache.TryGetValue(DashboardCacheKey, out DashboardSummary? cached) && cached is not null)
            return cached;

        var summary = new DashboardSummary();
        string sql = $"""
            SELECT
                (SELECT COUNT(*) FROM dbo.Products) AS TotalProducts,
                (SELECT COALESCE(SUM(Stock), 0) FROM dbo.Products) AS TotalStock,
                (SELECT COALESCE(SUM(CAST(Price AS DECIMAL(18,2)) * Stock), 0) FROM dbo.Products) AS InventoryValue,
                (SELECT COALESCE(SUM(Quantity), 0) FROM dbo.CartItems) AS CartItemCount,
                (SELECT COUNT(*) FROM dbo.WishlistItems) AS WishlistCount,
                (SELECT COUNT(*) FROM dbo.Orders) AS TotalOrders,
                (SELECT COUNT(*) FROM dbo.Users) AS TotalUsers,
                (SELECT COUNT(*) FROM dbo.Users WHERE Role = N'Seller') AS TotalSellers,
                (SELECT COALESCE(SUM(TotalAmount), 0) FROM dbo.Orders) AS TotalRevenue;

            SELECT TOP (6) {ProductSelect}
            FROM dbo.Products p
            LEFT JOIN dbo.Users u ON u.Id = p.SellerId
            ORDER BY p.Stock ASC, p.Id DESC;

            SELECT TOP (6) Id, CustomerName, TotalAmount, Status, CreatedAt
            FROM dbo.Orders
            ORDER BY CreatedAt DESC, Id DESC;

            SELECT Category, COUNT(*) AS ProductCount, COALESCE(SUM(Stock), 0) AS TotalStock
            FROM dbo.Products
            GROUP BY Category
            ORDER BY ProductCount DESC, Category ASC;
            """;

        await using var conn = CreateConnection();
        await conn.OpenAsync();
        await using var cmd = new SqlCommand(sql, conn);
        await using var reader = await cmd.ExecuteReaderAsync();

        if (await reader.ReadAsync())
        {
            summary.TotalProducts = reader.GetInt32(0);
            summary.TotalStock = reader.GetInt32(1);
            summary.InventoryValue = reader.GetDecimal(2);
            summary.CartItemCount = reader.GetInt32(3);
            summary.WishlistCount = reader.GetInt32(4);
            summary.TotalOrders = reader.GetInt32(5);
            summary.TotalUsers = reader.GetInt32(6);
            summary.TotalSellers = reader.GetInt32(7);
            summary.TotalRevenue = reader.GetDecimal(8);
        }

        if (await reader.NextResultAsync())
        {
            while (await reader.ReadAsync())
                summary.LowStockProducts.Add(ReadProduct(reader));
        }

        if (await reader.NextResultAsync())
        {
            while (await reader.ReadAsync())
            {
                summary.RecentOrders.Add(new OrderSummary
                {
                    Id = reader.GetInt32(0),
                    CustomerName = reader.GetString(1),
                    TotalAmount = reader.GetDecimal(2),
                    Status = reader.GetString(3),
                    CreatedAt = reader.GetDateTime(4)
                });
            }
        }

        if (await reader.NextResultAsync())
        {
            while (await reader.ReadAsync())
            {
                summary.CategoryStats.Add(new CategoryStat
                {
                    Category = reader.GetString(0),
                    ProductCount = reader.GetInt32(1),
                    TotalStock = reader.GetInt32(2)
                });
            }
        }

        _cache.Set(DashboardCacheKey, summary, CacheTtl);
        return summary;
    }

    // ---------------- Seller Hub ----------------

    public async Task<SellerSummary> GetSellerSummaryAsync(int sellerId)
    {
        var products = await GetSellerProductsAsync(sellerId);
        return new SellerSummary
        {
            TotalProducts = products.Count,
            TotalStock = products.Sum(p => p.Stock),
            InventoryValue = products.Sum(p => p.Price * p.Stock),
            LowStockCount = products.Count(p => p.Stock > 0 && p.Stock <= 5),
            OutOfStockCount = products.Count(p => p.Stock == 0),
            Products = products
        };
    }

    public async Task<List<Product>> GetSellerProductsAsync(int sellerId)
    {
        var list = new List<Product>();
        string sql = $"""
            SELECT {ProductSelect}
            FROM dbo.Products p
            LEFT JOIN dbo.Users u ON u.Id = p.SellerId
            WHERE p.SellerId = @SellerId
            ORDER BY p.Id DESC;
            """;

        await using var conn = CreateConnection();
        await conn.OpenAsync();
        await using var cmd = new SqlCommand(sql, conn);
        cmd.Parameters.Add("@SellerId", SqlDbType.Int).Value = sellerId;
        await using var reader = await cmd.ExecuteReaderAsync();

        while (await reader.ReadAsync())
            list.Add(ReadProduct(reader));

        return list;
    }

    // ---------------- Products ----------------

    public async Task<List<Product>> GetProductsAsync(string? category = null)
    {
        if (!_cache.TryGetValue(ProductsCacheKey, out List<Product>? products) || products is null)
        {
            products = [];
            string sql = $"""
                SELECT {ProductSelect}
                FROM dbo.Products p
                LEFT JOIN dbo.Users u ON u.Id = p.SellerId
                ORDER BY p.IsFeatured DESC, p.Id DESC;
                """;

            await using var conn = CreateConnection();
            await conn.OpenAsync();
            await using var cmd = new SqlCommand(sql, conn);
            await using var reader = await cmd.ExecuteReaderAsync();

            while (await reader.ReadAsync())
                products.Add(ReadProduct(reader));

            _cache.Set(ProductsCacheKey, products, CacheTtl);
        }

        if (string.IsNullOrWhiteSpace(category) || category.Equals("All", StringComparison.OrdinalIgnoreCase))
            return products;

        return products
            .Where(p => p.Category.Equals(category.Trim(), StringComparison.OrdinalIgnoreCase))
            .ToList();
    }

    public async Task<Product?> GetProductByIdAsync(int id)
    {
        string sql = $"""
            SELECT {ProductSelect}
            FROM dbo.Products p
            LEFT JOIN dbo.Users u ON u.Id = p.SellerId
            WHERE p.Id = @Id;
            """;

        await using var conn = CreateConnection();
        await conn.OpenAsync();
        await using var cmd = new SqlCommand(sql, conn);
        cmd.Parameters.Add("@Id", SqlDbType.Int).Value = id;
        await using var reader = await cmd.ExecuteReaderAsync();

        return await reader.ReadAsync() ? ReadProduct(reader) : null;
    }

    public async Task<Product> CreateProductAsync(ProductRequest req, int sellerId, string sellerName)
    {
        const string sql = """
            INSERT INTO dbo.Products (Name, Category, Brand, Price, OriginalPrice, Rating, ReviewCount, Stock, ImageUrl, Description, IsFeatured, SellerId)
            OUTPUT INSERTED.Id, INSERTED.Name, INSERTED.Category, INSERTED.Brand, INSERTED.Price, INSERTED.OriginalPrice,
                   INSERTED.Rating, INSERTED.ReviewCount, INSERTED.Stock, INSERTED.ImageUrl, INSERTED.Description, INSERTED.IsFeatured, INSERTED.SellerId
            VALUES (@Name, @Category, @Brand, @Price, @OriginalPrice, @Rating, @ReviewCount, @Stock, @ImageUrl, @Description, @IsFeatured, @SellerId);
            """;

        await using var conn = CreateConnection();
        await conn.OpenAsync();
        await using var cmd = new SqlCommand(sql, conn);
        BindProductParams(cmd, req);
        cmd.Parameters.Add("@SellerId", SqlDbType.Int).Value = sellerId;

        await using var reader = await cmd.ExecuteReaderAsync();
        await reader.ReadAsync();
        var created = new Product
        {
            Id = reader.GetInt32(0),
            Name = reader.GetString(1),
            Category = reader.GetString(2),
            Brand = reader.GetString(3),
            Price = reader.GetDecimal(4),
            OriginalPrice = reader.IsDBNull(5) ? null : reader.GetDecimal(5),
            Rating = reader.GetDecimal(6),
            ReviewCount = reader.GetInt32(7),
            Stock = reader.GetInt32(8),
            ImageUrl = reader.IsDBNull(9) ? null : reader.GetString(9),
            Description = reader.IsDBNull(10) ? null : reader.GetString(10),
            IsFeatured = reader.GetBoolean(11),
            SellerId = reader.IsDBNull(12) ? null : reader.GetInt32(12),
            SellerName = sellerName
        };

        InvalidateCache();
        return created;
    }

    public async Task<(bool Ok, bool Forbidden, bool NotFound)> UpdateProductAsync(int id, ProductRequest req, UserDto actor)
    {
        var existing = await GetProductByIdAsync(id);
        if (existing is null) return (false, false, true);

        var isAdmin = actor.Role.Equals("Admin", StringComparison.OrdinalIgnoreCase);
        var isOwnerSeller = actor.Role.Equals("Seller", StringComparison.OrdinalIgnoreCase) && existing.SellerId == actor.Id;
        if (!isAdmin && !isOwnerSeller) return (false, true, false);

        const string sql = """
            UPDATE dbo.Products
            SET Name = @Name, Category = @Category, Brand = @Brand, Price = @Price,
                OriginalPrice = @OriginalPrice, Rating = @Rating, ReviewCount = @ReviewCount,
                Stock = @Stock, ImageUrl = @ImageUrl, Description = @Description, IsFeatured = @IsFeatured
            WHERE Id = @Id;
            """;

        await using var conn = CreateConnection();
        await conn.OpenAsync();
        await using var cmd = new SqlCommand(sql, conn);
        cmd.Parameters.Add("@Id", SqlDbType.Int).Value = id;
        BindProductParams(cmd, req);

        await cmd.ExecuteNonQueryAsync();
        InvalidateCache();
        return (true, false, false);
    }

    public async Task<(bool Ok, bool Forbidden, bool NotFound)> DeleteProductAsync(int id, UserDto actor)
    {
        var existing = await GetProductByIdAsync(id);
        if (existing is null) return (false, false, true);

        var isAdmin = actor.Role.Equals("Admin", StringComparison.OrdinalIgnoreCase);
        var isOwnerSeller = actor.Role.Equals("Seller", StringComparison.OrdinalIgnoreCase) && existing.SellerId == actor.Id;
        if (!isAdmin && !isOwnerSeller) return (false, true, false);

        await using var conn = CreateConnection();
        await conn.OpenAsync();
        await using var cmd = new SqlCommand("DELETE FROM dbo.Products WHERE Id = @Id;", conn);
        cmd.Parameters.Add("@Id", SqlDbType.Int).Value = id;

        await cmd.ExecuteNonQueryAsync();
        InvalidateCache();
        return (true, false, false);
    }

    // ---------------- Wishlist ----------------

    public async Task<List<Product>> GetWishlistAsync()
    {
        var items = new List<Product>();
        string sql = $"""
            SELECT {ProductSelect}
            FROM dbo.WishlistItems w
            INNER JOIN dbo.Products p ON p.Id = w.ProductId
            LEFT JOIN dbo.Users u ON u.Id = p.SellerId
            ORDER BY w.CreatedAt DESC;
            """;

        await using var conn = CreateConnection();
        await conn.OpenAsync();
        await using var cmd = new SqlCommand(sql, conn);
        await using var reader = await cmd.ExecuteReaderAsync();

        while (await reader.ReadAsync())
            items.Add(ReadProduct(reader));

        return items;
    }

    public async Task<bool> ToggleWishlistAsync(int productId)
    {
        await using var conn = CreateConnection();
        await conn.OpenAsync();

        await using (var delCmd = new SqlCommand("DELETE FROM dbo.WishlistItems WHERE ProductId = @ProductId;", conn))
        {
            delCmd.Parameters.Add("@ProductId", SqlDbType.Int).Value = productId;
            if (await delCmd.ExecuteNonQueryAsync() > 0)
            {
                _cache.Remove(DashboardCacheKey);
                return false;
            }
        }

        await using (var insCmd = new SqlCommand(
            "INSERT INTO dbo.WishlistItems (ProductId) SELECT Id FROM dbo.Products WHERE Id = @ProductId;", conn))
        {
            insCmd.Parameters.Add("@ProductId", SqlDbType.Int).Value = productId;
            await insCmd.ExecuteNonQueryAsync();
        }

        _cache.Remove(DashboardCacheKey);
        return true;
    }

    public async Task<bool> RemoveFromWishlistAsync(int productId)
    {
        await using var conn = CreateConnection();
        await conn.OpenAsync();
        await using var cmd = new SqlCommand("DELETE FROM dbo.WishlistItems WHERE ProductId = @ProductId;", conn);
        cmd.Parameters.Add("@ProductId", SqlDbType.Int).Value = productId;
        var affected = await cmd.ExecuteNonQueryAsync() > 0;
        if (affected) _cache.Remove(DashboardCacheKey);
        return affected;
    }

    // ---------------- Cart ----------------

    public async Task<CartSummary> GetCartAsync()
    {
        var summary = new CartSummary();
        const string sql = """
            SELECT c.Id, c.ProductId, p.Name, p.Brand, p.Category, p.Price, p.OriginalPrice, c.Quantity, p.Stock, p.ImageUrl
            FROM dbo.CartItems c
            INNER JOIN dbo.Products p ON p.Id = c.ProductId
            ORDER BY c.Id;
            """;

        await using var conn = CreateConnection();
        await conn.OpenAsync();
        await using var cmd = new SqlCommand(sql, conn);
        await using var reader = await cmd.ExecuteReaderAsync();

        while (await reader.ReadAsync())
        {
            summary.Items.Add(new CartItem
            {
                Id = reader.GetInt32(0),
                ProductId = reader.GetInt32(1),
                ProductName = reader.GetString(2),
                Brand = reader.GetString(3),
                Category = reader.GetString(4),
                UnitPrice = reader.GetDecimal(5),
                OriginalPrice = reader.IsDBNull(6) ? null : reader.GetDecimal(6),
                Quantity = reader.GetInt32(7),
                Stock = reader.GetInt32(8),
                ImageUrl = reader.IsDBNull(9) ? null : reader.GetString(9)
            });
        }

        return summary;
    }

    public async Task<(bool Ok, string? Error)> AddToCartAsync(int productId, int quantity)
    {
        if (quantity <= 0)
            return (false, "Quantity must be at least 1.");

        await using var conn = CreateConnection();
        await conn.OpenAsync();
        await using var tx = (SqlTransaction)await conn.BeginTransactionAsync();

        try
        {
            int stock;
            await using (var stockCmd = new SqlCommand("SELECT Stock FROM dbo.Products WITH (UPDLOCK) WHERE Id = @ProductId;", conn, tx))
            {
                stockCmd.Parameters.Add("@ProductId", SqlDbType.Int).Value = productId;
                var result = await stockCmd.ExecuteScalarAsync();
                if (result is null)
                    return (false, "Product not found.");
                stock = Convert.ToInt32(result);
            }

            int existingQty = 0;
            int? cartId = null;
            await using (var findCmd = new SqlCommand("SELECT Id, Quantity FROM dbo.CartItems WHERE ProductId = @ProductId;", conn, tx))
            {
                findCmd.Parameters.Add("@ProductId", SqlDbType.Int).Value = productId;
                await using var reader = await findCmd.ExecuteReaderAsync();
                if (await reader.ReadAsync())
                {
                    cartId = reader.GetInt32(0);
                    existingQty = reader.GetInt32(1);
                }
            }

            var newQty = existingQty + quantity;
            if (newQty > stock)
                return (false, $"Only {stock} item(s) in stock.");

            if (cartId.HasValue)
            {
                await using var updateCmd = new SqlCommand("UPDATE dbo.CartItems SET Quantity = @Qty WHERE Id = @Id;", conn, tx);
                updateCmd.Parameters.Add("@Qty", SqlDbType.Int).Value = newQty;
                updateCmd.Parameters.Add("@Id", SqlDbType.Int).Value = cartId.Value;
                await updateCmd.ExecuteNonQueryAsync();
            }
            else
            {
                await using var insertCmd = new SqlCommand("INSERT INTO dbo.CartItems (ProductId, Quantity) VALUES (@ProductId, @Qty);", conn, tx);
                insertCmd.Parameters.Add("@ProductId", SqlDbType.Int).Value = productId;
                insertCmd.Parameters.Add("@Qty", SqlDbType.Int).Value = newQty;
                await insertCmd.ExecuteNonQueryAsync();
            }

            await tx.CommitAsync();
            InvalidateCache();
            return (true, null);
        }
        catch
        {
            await tx.RollbackAsync();
            throw;
        }
    }

    public async Task<(bool Ok, string? Error)> UpdateCartItemAsync(int cartItemId, int quantity)
    {
        if (quantity <= 0)
        {
            var removed = await RemoveCartItemAsync(cartItemId);
            return removed ? (true, null) : (false, "Cart item not found.");
        }

        await using var conn = CreateConnection();
        await conn.OpenAsync();

        const string checkSql = """
            SELECT p.Stock
            FROM dbo.CartItems c
            INNER JOIN dbo.Products p ON p.Id = c.ProductId
            WHERE c.Id = @Id;
            """;

        await using (var checkCmd = new SqlCommand(checkSql, conn))
        {
            checkCmd.Parameters.Add("@Id", SqlDbType.Int).Value = cartItemId;
            var result = await checkCmd.ExecuteScalarAsync();
            if (result is null)
                return (false, "Cart item not found.");
            var stock = Convert.ToInt32(result);
            if (quantity > stock)
                return (false, $"Only {stock} item(s) in stock.");
        }

        await using var updateCmd = new SqlCommand("UPDATE dbo.CartItems SET Quantity = @Qty WHERE Id = @Id;", conn);
        updateCmd.Parameters.Add("@Qty", SqlDbType.Int).Value = quantity;
        updateCmd.Parameters.Add("@Id", SqlDbType.Int).Value = cartItemId;
        await updateCmd.ExecuteNonQueryAsync();
        InvalidateCache();
        return (true, null);
    }

    public async Task<bool> RemoveCartItemAsync(int cartItemId)
    {
        await using var conn = CreateConnection();
        await conn.OpenAsync();
        await using var cmd = new SqlCommand("DELETE FROM dbo.CartItems WHERE Id = @Id;", conn);
        cmd.Parameters.Add("@Id", SqlDbType.Int).Value = cartItemId;
        var affected = await cmd.ExecuteNonQueryAsync() > 0;
        if (affected) InvalidateCache();
        return affected;
    }

    public async Task ClearCartAsync()
    {
        await using var conn = CreateConnection();
        await conn.OpenAsync();
        await using var cmd = new SqlCommand("DELETE FROM dbo.CartItems;", conn);
        await cmd.ExecuteNonQueryAsync();
        InvalidateCache();
    }

    // ---------------- Orders & Coupons ----------------

    private static (decimal Discount, string? AppliedCode) CalculateCoupon(decimal subtotal, string? rawCode)
    {
        var code = rawCode?.Trim().ToUpperInvariant();
        if (string.IsNullOrEmpty(code)) return (0m, null);

        return code switch
        {
            "EKART10" => (Math.Round(subtotal * 0.10m, 2), code),
            "SAVE500" when subtotal >= 5000m => (500m, code),
            "BIGSALE" when subtotal >= 20000m => (Math.Round(subtotal * 0.15m, 2), code),
            _ => (0m, null)
        };
    }

    public async Task<(Order? Order, string? Error)> PlaceOrderAsync(PlaceOrderRequest req)
    {
        await using var conn = CreateConnection();
        await conn.OpenAsync();
        await using var tx = (SqlTransaction)await conn.BeginTransactionAsync();

        try
        {
            var items = new List<CartItem>();
            const string cartSql = """
                SELECT c.Id, c.ProductId, p.Name, p.Price, c.Quantity, p.Stock
                FROM dbo.CartItems c
                INNER JOIN dbo.Products p WITH (UPDLOCK) ON p.Id = c.ProductId;
                """;

            await using (var cartCmd = new SqlCommand(cartSql, conn, tx))
            await using (var reader = await cartCmd.ExecuteReaderAsync())
            {
                while (await reader.ReadAsync())
                {
                    items.Add(new CartItem
                    {
                        Id = reader.GetInt32(0),
                        ProductId = reader.GetInt32(1),
                        ProductName = reader.GetString(2),
                        UnitPrice = reader.GetDecimal(3),
                        Quantity = reader.GetInt32(4),
                        Stock = reader.GetInt32(5)
                    });
                }
            }

            if (items.Count == 0)
                return (null, "Your cart is empty.");

            foreach (var item in items)
            {
                if (item.Quantity > item.Stock)
                    return (null, $"Not enough stock for {item.ProductName} (available: {item.Stock}).");
            }

            var subtotal = items.Sum(i => i.UnitPrice * i.Quantity);
            var (discount, appliedCode) = CalculateCoupon(subtotal, req.CouponCode);
            var totalAmount = Math.Max(0, subtotal - discount);

            int orderId;
            DateTime createdAt;
            const string orderSql = """
                INSERT INTO dbo.Orders (CustomerName, ShippingAddress, CouponCode, DiscountAmount, TotalAmount, Status)
                OUTPUT INSERTED.Id, INSERTED.CreatedAt
                VALUES (@CustomerName, @ShippingAddress, @CouponCode, @DiscountAmount, @TotalAmount, N'Confirmed');
                """;

            await using (var orderCmd = new SqlCommand(orderSql, conn, tx))
            {
                orderCmd.Parameters.Add("@CustomerName", SqlDbType.NVarChar, 100).Value = req.CustomerName.Trim();
                orderCmd.Parameters.Add("@ShippingAddress", SqlDbType.NVarChar, 250).Value =
                    string.IsNullOrWhiteSpace(req.ShippingAddress) ? DBNull.Value : req.ShippingAddress.Trim();
                orderCmd.Parameters.Add("@CouponCode", SqlDbType.NVarChar, 30).Value =
                    appliedCode is null ? DBNull.Value : appliedCode;
                var discountParam = orderCmd.Parameters.Add("@DiscountAmount", SqlDbType.Decimal);
                discountParam.Precision = 10;
                discountParam.Scale = 2;
                discountParam.Value = discount;
                var totalParam = orderCmd.Parameters.Add("@TotalAmount", SqlDbType.Decimal);
                totalParam.Precision = 10;
                totalParam.Scale = 2;
                totalParam.Value = totalAmount;

                await using var reader = await orderCmd.ExecuteReaderAsync();
                await reader.ReadAsync();
                orderId = reader.GetInt32(0);
                createdAt = reader.GetDateTime(1);
            }

            var orderItems = new List<OrderItem>();
            foreach (var item in items)
            {
                int orderItemId;
                const string itemSql = """
                    INSERT INTO dbo.OrderItems (OrderId, ProductId, ProductName, UnitPrice, Quantity)
                    OUTPUT INSERTED.Id
                    VALUES (@OrderId, @ProductId, @ProductName, @UnitPrice, @Quantity);
                    """;

                await using (var itemCmd = new SqlCommand(itemSql, conn, tx))
                {
                    itemCmd.Parameters.Add("@OrderId", SqlDbType.Int).Value = orderId;
                    itemCmd.Parameters.Add("@ProductId", SqlDbType.Int).Value = item.ProductId;
                    itemCmd.Parameters.Add("@ProductName", SqlDbType.NVarChar, 100).Value = item.ProductName;
                    var priceParam = itemCmd.Parameters.Add("@UnitPrice", SqlDbType.Decimal);
                    priceParam.Precision = 10;
                    priceParam.Scale = 2;
                    priceParam.Value = item.UnitPrice;
                    itemCmd.Parameters.Add("@Quantity", SqlDbType.Int).Value = item.Quantity;

                    orderItemId = Convert.ToInt32(await itemCmd.ExecuteScalarAsync());
                }

                await using (var stockCmd = new SqlCommand(
                    "UPDATE dbo.Products SET Stock = Stock - @Qty WHERE Id = @ProductId;", conn, tx))
                {
                    stockCmd.Parameters.Add("@Qty", SqlDbType.Int).Value = item.Quantity;
                    stockCmd.Parameters.Add("@ProductId", SqlDbType.Int).Value = item.ProductId;
                    await stockCmd.ExecuteNonQueryAsync();
                }

                orderItems.Add(new OrderItem
                {
                    Id = orderItemId,
                    ProductId = item.ProductId,
                    ProductName = item.ProductName,
                    UnitPrice = item.UnitPrice,
                    Quantity = item.Quantity
                });
            }

            await using (var clearCmd = new SqlCommand("DELETE FROM dbo.CartItems;", conn, tx))
            {
                await clearCmd.ExecuteNonQueryAsync();
            }

            await tx.CommitAsync();
            InvalidateCache();

            return (new Order
            {
                Id = orderId,
                CustomerName = req.CustomerName.Trim(),
                ShippingAddress = req.ShippingAddress?.Trim(),
                CouponCode = appliedCode,
                DiscountAmount = discount,
                TotalAmount = totalAmount,
                Status = "Confirmed",
                CreatedAt = createdAt,
                Items = orderItems
            }, null);
        }
        catch
        {
            await tx.RollbackAsync();
            throw;
        }
    }

    public async Task<List<Order>> GetOrdersAsync()
    {
        var orders = new List<Order>();
        var orderMap = new Dictionary<int, Order>();

        const string sql = """
            SELECT o.Id, o.CustomerName, o.ShippingAddress, o.CouponCode, o.DiscountAmount,
                   o.TotalAmount, o.Status, o.CreatedAt,
                   oi.Id, oi.ProductId, oi.ProductName, oi.UnitPrice, oi.Quantity
            FROM dbo.Orders o
            LEFT JOIN dbo.OrderItems oi ON oi.OrderId = o.Id
            ORDER BY o.Id DESC, oi.Id ASC;
            """;

        await using var conn = CreateConnection();
        await conn.OpenAsync();
        await using var cmd = new SqlCommand(sql, conn);
        await using var reader = await cmd.ExecuteReaderAsync();

        while (await reader.ReadAsync())
        {
            var orderId = reader.GetInt32(0);
            if (!orderMap.TryGetValue(orderId, out var order))
            {
                order = new Order
                {
                    Id = orderId,
                    CustomerName = reader.GetString(1),
                    ShippingAddress = reader.IsDBNull(2) ? null : reader.GetString(2),
                    CouponCode = reader.IsDBNull(3) ? null : reader.GetString(3),
                    DiscountAmount = reader.GetDecimal(4),
                    TotalAmount = reader.GetDecimal(5),
                    Status = reader.GetString(6),
                    CreatedAt = reader.GetDateTime(7)
                };
                orderMap[orderId] = order;
                orders.Add(order);
            }

            if (!reader.IsDBNull(8))
            {
                order.Items.Add(new OrderItem
                {
                    Id = reader.GetInt32(8),
                    ProductId = reader.IsDBNull(9) ? null : reader.GetInt32(9),
                    ProductName = reader.GetString(10),
                    UnitPrice = reader.GetDecimal(11),
                    Quantity = reader.GetInt32(12)
                });
            }
        }

        return orders;
    }

    public async Task<(bool Ok, string? Error)> UpdateOrderStatusAsync(int orderId, string status)
    {
        var normalized = status.Trim();
        if (!ValidOrderStatuses.Contains(normalized))
            return (false, "Invalid order status.");

        normalized = char.ToUpper(normalized[0]) + normalized[1..].ToLowerInvariant();

        await using var conn = CreateConnection();
        await conn.OpenAsync();
        await using var cmd = new SqlCommand("UPDATE dbo.Orders SET Status = @Status WHERE Id = @Id;", conn);
        cmd.Parameters.Add("@Status", SqlDbType.NVarChar, 30).Value = normalized;
        cmd.Parameters.Add("@Id", SqlDbType.Int).Value = orderId;

        var affected = await cmd.ExecuteNonQueryAsync() > 0;
        if (affected) InvalidateCache();
        return affected ? (true, null) : (false, "Order not found.");
    }

    // ---------------- Saved User Addresses ----------------

    public async Task<List<UserAddress>> GetAddressesAsync(int userId)
    {
        var list = new List<UserAddress>();
        const string sql = """
            SELECT Id, UserId, Label, RecipientName, Phone, AddressLine, City, Pincode, IsDefault, CreatedAt
            FROM dbo.UserAddresses
            WHERE UserId = @UserId
            ORDER BY IsDefault DESC, Id DESC;
            """;

        await using var conn = CreateConnection();
        await conn.OpenAsync();
        await using var cmd = new SqlCommand(sql, conn);
        cmd.Parameters.Add("@UserId", SqlDbType.Int).Value = userId;
        await using var reader = await cmd.ExecuteReaderAsync();

        while (await reader.ReadAsync())
        {
            list.Add(new UserAddress
            {
                Id = reader.GetInt32(0),
                UserId = reader.GetInt32(1),
                Label = reader.GetString(2),
                RecipientName = reader.GetString(3),
                Phone = reader.IsDBNull(4) ? null : reader.GetString(4),
                AddressLine = reader.GetString(5),
                City = reader.GetString(6),
                Pincode = reader.GetString(7),
                IsDefault = reader.GetBoolean(8),
                CreatedAt = reader.GetDateTime(9)
            });
        }

        return list;
    }

    public async Task<UserAddress> CreateAddressAsync(int userId, AddressRequest req)
    {
        await using var conn = CreateConnection();
        await conn.OpenAsync();
        await using var tx = (SqlTransaction)await conn.BeginTransactionAsync();

        try
        {
            bool makeDefault = req.IsDefault;
            if (!makeDefault)
            {
                await using var cntCmd = new SqlCommand("SELECT COUNT(1) FROM dbo.UserAddresses WHERE UserId = @UserId;", conn, tx);
                cntCmd.Parameters.Add("@UserId", SqlDbType.Int).Value = userId;
                if (Convert.ToInt32(await cntCmd.ExecuteScalarAsync()) == 0)
                    makeDefault = true;
            }

            if (makeDefault)
            {
                await using var unsetCmd = new SqlCommand("UPDATE dbo.UserAddresses SET IsDefault = 0 WHERE UserId = @UserId;", conn, tx);
                unsetCmd.Parameters.Add("@UserId", SqlDbType.Int).Value = userId;
                await unsetCmd.ExecuteNonQueryAsync();
            }

            const string sql = """
                INSERT INTO dbo.UserAddresses (UserId, Label, RecipientName, Phone, AddressLine, City, Pincode, IsDefault)
                OUTPUT INSERTED.Id, INSERTED.UserId, INSERTED.Label, INSERTED.RecipientName, INSERTED.Phone,
                       INSERTED.AddressLine, INSERTED.City, INSERTED.Pincode, INSERTED.IsDefault, INSERTED.CreatedAt
                VALUES (@UserId, @Label, @RecipientName, @Phone, @AddressLine, @City, @Pincode, @IsDefault);
                """;

            await using var cmd = new SqlCommand(sql, conn, tx);
            cmd.Parameters.Add("@UserId", SqlDbType.Int).Value = userId;
            cmd.Parameters.Add("@Label", SqlDbType.NVarChar, 40).Value = req.Label.Trim();
            cmd.Parameters.Add("@RecipientName", SqlDbType.NVarChar, 100).Value = req.RecipientName.Trim();
            cmd.Parameters.Add("@Phone", SqlDbType.NVarChar, 20).Value = string.IsNullOrWhiteSpace(req.Phone) ? DBNull.Value : req.Phone.Trim();
            cmd.Parameters.Add("@AddressLine", SqlDbType.NVarChar, 250).Value = req.AddressLine.Trim();
            cmd.Parameters.Add("@City", SqlDbType.NVarChar, 80).Value = req.City.Trim();
            cmd.Parameters.Add("@Pincode", SqlDbType.NVarChar, 15).Value = req.Pincode.Trim();
            cmd.Parameters.Add("@IsDefault", SqlDbType.Bit).Value = makeDefault;

            await using var reader = await cmd.ExecuteReaderAsync();
            await reader.ReadAsync();
            var created = new UserAddress
            {
                Id = reader.GetInt32(0),
                UserId = reader.GetInt32(1),
                Label = reader.GetString(2),
                RecipientName = reader.GetString(3),
                Phone = reader.IsDBNull(4) ? null : reader.GetString(4),
                AddressLine = reader.GetString(5),
                City = reader.GetString(6),
                Pincode = reader.GetString(7),
                IsDefault = reader.GetBoolean(8),
                CreatedAt = reader.GetDateTime(9)
            };
            await reader.CloseAsync();

            await tx.CommitAsync();
            return created;
        }
        catch
        {
            await tx.RollbackAsync();
            throw;
        }
    }

    public async Task<bool> UpdateAddressAsync(int userId, int addressId, AddressRequest req)
    {
        await using var conn = CreateConnection();
        await conn.OpenAsync();
        await using var tx = (SqlTransaction)await conn.BeginTransactionAsync();

        try
        {
            if (req.IsDefault)
            {
                await using var unsetCmd = new SqlCommand("UPDATE dbo.UserAddresses SET IsDefault = 0 WHERE UserId = @UserId;", conn, tx);
                unsetCmd.Parameters.Add("@UserId", SqlDbType.Int).Value = userId;
                await unsetCmd.ExecuteNonQueryAsync();
            }

            const string sql = """
                UPDATE dbo.UserAddresses
                SET Label = @Label, RecipientName = @RecipientName, Phone = @Phone,
                    AddressLine = @AddressLine, City = @City, Pincode = @Pincode, IsDefault = @IsDefault
                WHERE Id = @Id AND UserId = @UserId;
                """;

            await using var cmd = new SqlCommand(sql, conn, tx);
            cmd.Parameters.Add("@Id", SqlDbType.Int).Value = addressId;
            cmd.Parameters.Add("@UserId", SqlDbType.Int).Value = userId;
            cmd.Parameters.Add("@Label", SqlDbType.NVarChar, 40).Value = req.Label.Trim();
            cmd.Parameters.Add("@RecipientName", SqlDbType.NVarChar, 100).Value = req.RecipientName.Trim();
            cmd.Parameters.Add("@Phone", SqlDbType.NVarChar, 20).Value = string.IsNullOrWhiteSpace(req.Phone) ? DBNull.Value : req.Phone.Trim();
            cmd.Parameters.Add("@AddressLine", SqlDbType.NVarChar, 250).Value = req.AddressLine.Trim();
            cmd.Parameters.Add("@City", SqlDbType.NVarChar, 80).Value = req.City.Trim();
            cmd.Parameters.Add("@Pincode", SqlDbType.NVarChar, 15).Value = req.Pincode.Trim();
            cmd.Parameters.Add("@IsDefault", SqlDbType.Bit).Value = req.IsDefault;

            var affected = await cmd.ExecuteNonQueryAsync() > 0;
            await tx.CommitAsync();
            return affected;
        }
        catch
        {
            await tx.RollbackAsync();
            throw;
        }
    }

    public async Task<bool> SetDefaultAddressAsync(int userId, int addressId)
    {
        await using var conn = CreateConnection();
        await conn.OpenAsync();
        await using var tx = (SqlTransaction)await conn.BeginTransactionAsync();

        try
        {
            await using var unsetCmd = new SqlCommand("UPDATE dbo.UserAddresses SET IsDefault = 0 WHERE UserId = @UserId;", conn, tx);
            unsetCmd.Parameters.Add("@UserId", SqlDbType.Int).Value = userId;
            await unsetCmd.ExecuteNonQueryAsync();

            await using var setCmd = new SqlCommand("UPDATE dbo.UserAddresses SET IsDefault = 1 WHERE Id = @Id AND UserId = @UserId;", conn, tx);
            setCmd.Parameters.Add("@Id", SqlDbType.Int).Value = addressId;
            setCmd.Parameters.Add("@UserId", SqlDbType.Int).Value = userId;
            var ok = await setCmd.ExecuteNonQueryAsync() > 0;

            await tx.CommitAsync();
            return ok;
        }
        catch
        {
            await tx.RollbackAsync();
            throw;
        }
    }

    public async Task<bool> DeleteAddressAsync(int userId, int addressId)
    {
        await using var conn = CreateConnection();
        await conn.OpenAsync();
        await using var cmd = new SqlCommand("DELETE FROM dbo.UserAddresses WHERE Id = @Id AND UserId = @UserId;", conn);
        cmd.Parameters.Add("@Id", SqlDbType.Int).Value = addressId;
        cmd.Parameters.Add("@UserId", SqlDbType.Int).Value = userId;
        return await cmd.ExecuteNonQueryAsync() > 0;
    }

    // ---------------- Product Reviews ----------------

    public async Task<List<ProductReview>> GetReviewsAsync(int productId)
    {
        var list = new List<ProductReview>();
        const string sql = """
            SELECT r.Id, r.ProductId, r.UserId, u.FullName, r.Rating, r.Comment, r.CreatedAt
            FROM dbo.Reviews r
            INNER JOIN dbo.Users u ON u.Id = r.UserId
            WHERE r.ProductId = @ProductId
            ORDER BY r.CreatedAt DESC, r.Id DESC;
            """;

        await using var conn = CreateConnection();
        await conn.OpenAsync();
        await using var cmd = new SqlCommand(sql, conn);
        cmd.Parameters.Add("@ProductId", SqlDbType.Int).Value = productId;
        await using var reader = await cmd.ExecuteReaderAsync();

        while (await reader.ReadAsync())
        {
            list.Add(new ProductReview
            {
                Id = reader.GetInt32(0),
                ProductId = reader.GetInt32(1),
                UserId = reader.GetInt32(2),
                UserName = reader.GetString(3),
                Rating = reader.GetInt32(4),
                Comment = reader.GetString(5),
                CreatedAt = reader.GetDateTime(6)
            });
        }

        return list;
    }

    public async Task<(ProductReview? Review, decimal NewRating, int NewCount, string? Error)> AddReviewAsync(
        int productId, UserDto user, ReviewRequest req)
    {
        await using var conn = CreateConnection();
        await conn.OpenAsync();
        await using var tx = (SqlTransaction)await conn.BeginTransactionAsync();

        try
        {
            await using (var existsCmd = new SqlCommand("SELECT COUNT(1) FROM dbo.Products WHERE Id = @Id;", conn, tx))
            {
                existsCmd.Parameters.Add("@Id", SqlDbType.Int).Value = productId;
                if (Convert.ToInt32(await existsCmd.ExecuteScalarAsync()) == 0)
                    return (null, 0, 0, "Product not found.");
            }

            ProductReview review;
            const string insertSql = """
                INSERT INTO dbo.Reviews (ProductId, UserId, Rating, Comment)
                OUTPUT INSERTED.Id, INSERTED.CreatedAt
                VALUES (@ProductId, @UserId, @Rating, @Comment);
                """;

            await using (var insCmd = new SqlCommand(insertSql, conn, tx))
            {
                insCmd.Parameters.Add("@ProductId", SqlDbType.Int).Value = productId;
                insCmd.Parameters.Add("@UserId", SqlDbType.Int).Value = user.Id;
                insCmd.Parameters.Add("@Rating", SqlDbType.Int).Value = req.Rating;
                insCmd.Parameters.Add("@Comment", SqlDbType.NVarChar, 500).Value = req.Comment.Trim();

                await using var reader = await insCmd.ExecuteReaderAsync();
                await reader.ReadAsync();
                review = new ProductReview
                {
                    Id = reader.GetInt32(0),
                    ProductId = productId,
                    UserId = user.Id,
                    UserName = user.FullName,
                    Rating = req.Rating,
                    Comment = req.Comment.Trim(),
                    CreatedAt = reader.GetDateTime(1)
                };
            }

            decimal newAvg;
            int newCount;
            const string statsSql = """
                SELECT CAST(ROUND(AVG(CAST(Rating AS DECIMAL(4,2))), 1) AS DECIMAL(2,1)), COUNT(*)
                FROM dbo.Reviews
                WHERE ProductId = @ProductId;
                """;

            await using (var statsCmd = new SqlCommand(statsSql, conn, tx))
            {
                statsCmd.Parameters.Add("@ProductId", SqlDbType.Int).Value = productId;
                await using var reader = await statsCmd.ExecuteReaderAsync();
                await reader.ReadAsync();
                newAvg = reader.GetDecimal(0);
                newCount = reader.GetInt32(1);
            }

            await using (var updCmd = new SqlCommand(
                "UPDATE dbo.Products SET Rating = @Rating, ReviewCount = @ReviewCount WHERE Id = @ProductId;", conn, tx))
            {
                var rParam = updCmd.Parameters.Add("@Rating", SqlDbType.Decimal);
                rParam.Precision = 2;
                rParam.Scale = 1;
                rParam.Value = newAvg;
                updCmd.Parameters.Add("@ReviewCount", SqlDbType.Int).Value = newCount;
                updCmd.Parameters.Add("@ProductId", SqlDbType.Int).Value = productId;
                await updCmd.ExecuteNonQueryAsync();
            }

            await tx.CommitAsync();
            InvalidateCache();
            return (review, newAvg, newCount, null);
        }
        catch
        {
            await tx.RollbackAsync();
            throw;
        }
    }
}
