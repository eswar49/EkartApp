using System.ComponentModel.DataAnnotations;

namespace EkartApi.Models;

public class Product
{
    public int Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public string Category { get; set; } = "Accessories";
    public string Brand { get; set; } = "Ekart";
    public decimal Price { get; set; }
    public decimal? OriginalPrice { get; set; }
    public decimal Rating { get; set; } = 4.3m;
    public int ReviewCount { get; set; } = 120;
    public int Stock { get; set; }
    public string? ImageUrl { get; set; }
    public string? Description { get; set; }
    public bool IsFeatured { get; set; }
    public int? SellerId { get; set; }
    public string? SellerName { get; set; }
    public int DiscountPercent =>
        OriginalPrice.HasValue && OriginalPrice.Value > Price && OriginalPrice.Value > 0
            ? (int)Math.Round((OriginalPrice.Value - Price) / OriginalPrice.Value * 100m)
            : 0;
}

public class ProductRequest
{
    [Required, StringLength(100)]
    public string Name { get; set; } = string.Empty;

    [StringLength(50)]
    public string Category { get; set; } = "Accessories";

    [StringLength(60)]
    public string Brand { get; set; } = "Ekart";

    [Range(0, 10000000)]
    public decimal Price { get; set; }

    [Range(0, 10000000)]
    public decimal? OriginalPrice { get; set; }

    [Range(0, 5)]
    public decimal Rating { get; set; } = 4.3m;

    [Range(0, 1000000)]
    public int ReviewCount { get; set; } = 120;

    [Range(0, 1000000)]
    public int Stock { get; set; }

    [StringLength(300)]
    public string? ImageUrl { get; set; }

    [StringLength(500)]
    public string? Description { get; set; }

    public bool IsFeatured { get; set; }
}

public class CartItem
{
    public int Id { get; set; }
    public int ProductId { get; set; }
    public string ProductName { get; set; } = string.Empty;
    public string Brand { get; set; } = string.Empty;
    public string Category { get; set; } = string.Empty;
    public decimal UnitPrice { get; set; }
    public decimal? OriginalPrice { get; set; }
    public int Quantity { get; set; }
    public int Stock { get; set; }
    public string? ImageUrl { get; set; }
    public decimal LineTotal => UnitPrice * Quantity;
    public decimal LineMrp => (OriginalPrice ?? UnitPrice) * Quantity;
}

public class CartAddRequest
{
    public int ProductId { get; set; }

    [Range(1, 1000)]
    public int Quantity { get; set; } = 1;
}

public class CartUpdateRequest
{
    [Range(0, 1000)]
    public int Quantity { get; set; }
}

public class CartSummary
{
    public List<CartItem> Items { get; set; } = [];
    public int TotalItems => Items.Sum(i => i.Quantity);
    public decimal TotalMrp => Items.Sum(i => i.LineMrp);
    public decimal TotalAmount => Items.Sum(i => i.LineTotal);
    public decimal ProductDiscount => Math.Max(0, TotalMrp - TotalAmount);
}

public class PlaceOrderRequest
{
    [Required, StringLength(100)]
    public string CustomerName { get; set; } = string.Empty;

    [StringLength(250)]
    public string? ShippingAddress { get; set; }

    [StringLength(30)]
    public string? CouponCode { get; set; }
}

public class UpdateOrderStatusRequest
{
    [Required]
    public string Status { get; set; } = "Confirmed";
}

public class OrderItem
{
    public int Id { get; set; }
    public int? ProductId { get; set; }
    public string ProductName { get; set; } = string.Empty;
    public decimal UnitPrice { get; set; }
    public int Quantity { get; set; }
    public decimal LineTotal => UnitPrice * Quantity;
}

public class Order
{
    public int Id { get; set; }
    public string CustomerName { get; set; } = string.Empty;
    public string? ShippingAddress { get; set; }
    public string? CouponCode { get; set; }
    public decimal DiscountAmount { get; set; }
    public decimal TotalAmount { get; set; }
    public string Status { get; set; } = "Confirmed";
    public DateTime CreatedAt { get; set; }
    public List<OrderItem> Items { get; set; } = [];
}

public class CategoryStat
{
    public string Category { get; set; } = string.Empty;
    public int ProductCount { get; set; }
    public int TotalStock { get; set; }
}

public class DashboardSummary
{
    public int TotalProducts { get; set; }
    public int TotalStock { get; set; }
    public decimal InventoryValue { get; set; }
    public int CartItemCount { get; set; }
    public int WishlistCount { get; set; }
    public int TotalOrders { get; set; }
    public int TotalUsers { get; set; }
    public int TotalSellers { get; set; }
    public decimal TotalRevenue { get; set; }
    public List<Product> LowStockProducts { get; set; } = [];
    public List<OrderSummary> RecentOrders { get; set; } = [];
    public List<CategoryStat> CategoryStats { get; set; } = [];
}

public class SellerSummary
{
    public int TotalProducts { get; set; }
    public int TotalStock { get; set; }
    public decimal InventoryValue { get; set; }
    public int LowStockCount { get; set; }
    public int OutOfStockCount { get; set; }
    public List<Product> Products { get; set; } = [];
}

public class OrderSummary
{
    public int Id { get; set; }
    public string CustomerName { get; set; } = string.Empty;
    public decimal TotalAmount { get; set; }
    public string Status { get; set; } = "Confirmed";
    public DateTime CreatedAt { get; set; }
}

public class UserDto
{
    public int Id { get; set; }
    public string FullName { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string? Phone { get; set; }
    public string Role { get; set; } = "Customer";
    public DateTime CreatedAt { get; set; }
}

public class UpdateRoleRequest
{
    [Required]
    public string Role { get; set; } = "Customer";
}

public class RegisterRequest
{
    [Required, StringLength(100, MinimumLength = 2)]
    public string FullName { get; set; } = string.Empty;

    [Required, EmailAddress, StringLength(150)]
    public string Email { get; set; } = string.Empty;

    [StringLength(20)]
    public string? Phone { get; set; }

    [StringLength(20)]
    public string Role { get; set; } = "Customer";

    [Required, StringLength(100, MinimumLength = 6)]
    public string Password { get; set; } = string.Empty;
}

public class LoginRequest
{
    [Required, EmailAddress]
    public string Email { get; set; } = string.Empty;

    [Required]
    public string Password { get; set; } = string.Empty;
}

public class AuthResponse
{
    public string Token { get; set; } = string.Empty;
    public UserDto User { get; set; } = new();
}

public class UpdateProfileRequest
{
    [Required, StringLength(100, MinimumLength = 2)]
    public string FullName { get; set; } = string.Empty;

    [StringLength(20)]
    public string? Phone { get; set; }
}

public class UserAddress
{
    public int Id { get; set; }
    public int UserId { get; set; }
    public string Label { get; set; } = "Home";
    public string RecipientName { get; set; } = string.Empty;
    public string? Phone { get; set; }
    public string AddressLine { get; set; } = string.Empty;
    public string City { get; set; } = string.Empty;
    public string Pincode { get; set; } = string.Empty;
    public bool IsDefault { get; set; }
    public DateTime CreatedAt { get; set; }
    public string Formatted =>
        $"{RecipientName}, {AddressLine}, {City} - {Pincode}" +
        (string.IsNullOrWhiteSpace(Phone) ? "" : $" ({Phone})");
}

public class AddressRequest
{
    [Required, StringLength(40)]
    public string Label { get; set; } = "Home";

    [Required, StringLength(100)]
    public string RecipientName { get; set; } = string.Empty;

    [StringLength(20)]
    public string? Phone { get; set; }

    [Required, StringLength(250)]
    public string AddressLine { get; set; } = string.Empty;

    [Required, StringLength(80)]
    public string City { get; set; } = string.Empty;

    [Required, StringLength(15)]
    public string Pincode { get; set; } = string.Empty;

    public bool IsDefault { get; set; }
}

public class ProductReview
{
    public int Id { get; set; }
    public int ProductId { get; set; }
    public int UserId { get; set; }
    public string UserName { get; set; } = string.Empty;
    public int Rating { get; set; }
    public string Comment { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; }
}

public class ReviewRequest
{
    [Range(1, 5)]
    public int Rating { get; set; } = 5;

    [Required, StringLength(500, MinimumLength = 3)]
    public string Comment { get; set; } = string.Empty;
}
