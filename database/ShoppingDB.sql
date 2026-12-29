IF DB_ID(N'ShoppingDB') IS NULL
BEGIN
    CREATE DATABASE ShoppingDB;
END
GO

USE ShoppingDB;
GO

-- ---------------- Tables ----------------

IF OBJECT_ID(N'dbo.Products', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.Products (
        Id INT IDENTITY(1,1) PRIMARY KEY,
        Name NVARCHAR(100) NOT NULL,
        Category NVARCHAR(50) NOT NULL DEFAULT N'Accessories',
        Brand NVARCHAR(60) NOT NULL DEFAULT N'Ekart',
        Price DECIMAL(10,2) NOT NULL CHECK (Price >= 0),
        OriginalPrice DECIMAL(10,2) NULL,
        Rating DECIMAL(2,1) NOT NULL DEFAULT 4.3 CHECK (Rating >= 0 AND Rating <= 5),
        ReviewCount INT NOT NULL DEFAULT 120 CHECK (ReviewCount >= 0),
        Stock INT NOT NULL DEFAULT 0 CHECK (Stock >= 0),
        ImageUrl NVARCHAR(300) NULL,
        Description NVARCHAR(500) NULL,
        IsFeatured BIT NOT NULL DEFAULT 0
    );
END
GO

IF COL_LENGTH(N'dbo.Products', N'ImageUrl') IS NULL
    ALTER TABLE dbo.Products ADD ImageUrl NVARCHAR(300) NULL;
IF COL_LENGTH(N'dbo.Products', N'Category') IS NULL
    ALTER TABLE dbo.Products ADD Category NVARCHAR(50) NOT NULL CONSTRAINT DF_Products_Category DEFAULT N'Accessories';
IF COL_LENGTH(N'dbo.Products', N'Brand') IS NULL
    ALTER TABLE dbo.Products ADD Brand NVARCHAR(60) NOT NULL CONSTRAINT DF_Products_Brand DEFAULT N'Ekart';
IF COL_LENGTH(N'dbo.Products', N'OriginalPrice') IS NULL
    ALTER TABLE dbo.Products ADD OriginalPrice DECIMAL(10,2) NULL;
IF COL_LENGTH(N'dbo.Products', N'Rating') IS NULL
    ALTER TABLE dbo.Products ADD Rating DECIMAL(2,1) NOT NULL CONSTRAINT DF_Products_Rating DEFAULT 4.3;
IF COL_LENGTH(N'dbo.Products', N'ReviewCount') IS NULL
    ALTER TABLE dbo.Products ADD ReviewCount INT NOT NULL CONSTRAINT DF_Products_ReviewCount DEFAULT 120;
IF COL_LENGTH(N'dbo.Products', N'Description') IS NULL
    ALTER TABLE dbo.Products ADD Description NVARCHAR(500) NULL;
IF COL_LENGTH(N'dbo.Products', N'IsFeatured') IS NULL
    ALTER TABLE dbo.Products ADD IsFeatured BIT NOT NULL CONSTRAINT DF_Products_IsFeatured DEFAULT 0;
GO

IF OBJECT_ID(N'dbo.CartItems', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.CartItems (
        Id INT IDENTITY(1,1) PRIMARY KEY,
        ProductId INT NOT NULL,
        Quantity INT NOT NULL CHECK (Quantity > 0),
        CONSTRAINT FK_CartItems_Products FOREIGN KEY (ProductId) REFERENCES dbo.Products(Id) ON DELETE CASCADE,
        CONSTRAINT UQ_CartItems_ProductId UNIQUE (ProductId)
    );
END
GO

IF OBJECT_ID(N'dbo.WishlistItems', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.WishlistItems (
        Id INT IDENTITY(1,1) PRIMARY KEY,
        ProductId INT NOT NULL,
        CreatedAt DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
        CONSTRAINT FK_WishlistItems_Products FOREIGN KEY (ProductId) REFERENCES dbo.Products(Id) ON DELETE CASCADE,
        CONSTRAINT UQ_WishlistItems_ProductId UNIQUE (ProductId)
    );
END
GO

IF OBJECT_ID(N'dbo.Users', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.Users (
        Id INT IDENTITY(1,1) PRIMARY KEY,
        FullName NVARCHAR(100) NOT NULL,
        Email NVARCHAR(150) NOT NULL,
        Phone NVARCHAR(20) NULL,
        Role NVARCHAR(20) NOT NULL DEFAULT N'Customer',
        PasswordHash NVARCHAR(256) NOT NULL,
        CreatedAt DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
        CONSTRAINT UQ_Users_Email UNIQUE (Email),
        CONSTRAINT CK_Users_Role CHECK (Role IN (N'Customer', N'Seller', N'Admin'))
    );
END
GO

IF COL_LENGTH(N'dbo.Users', N'Role') IS NULL
BEGIN
    ALTER TABLE dbo.Users ADD Role NVARCHAR(20) NOT NULL CONSTRAINT DF_Users_Role DEFAULT N'Customer';
END
GO

IF NOT EXISTS (SELECT 1 FROM sys.check_constraints WHERE name = N'CK_Users_Role' AND parent_object_id = OBJECT_ID(N'dbo.Users'))
BEGIN
    ALTER TABLE dbo.Users ADD CONSTRAINT CK_Users_Role CHECK (Role IN (N'Customer', N'Seller', N'Admin'));
END
GO

IF COL_LENGTH(N'dbo.Products', N'SellerId') IS NULL
BEGIN
    ALTER TABLE dbo.Products ADD SellerId INT NULL;
    ALTER TABLE dbo.Products ADD CONSTRAINT FK_Products_Users FOREIGN KEY (SellerId) REFERENCES dbo.Users(Id) ON DELETE SET NULL;
END
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_Products_SellerId' AND object_id = OBJECT_ID(N'dbo.Products'))
    CREATE NONCLUSTERED INDEX IX_Products_SellerId ON dbo.Products (SellerId);
GO

IF OBJECT_ID(N'dbo.UserAddresses', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.UserAddresses (
        Id INT IDENTITY(1,1) PRIMARY KEY,
        UserId INT NOT NULL,
        Label NVARCHAR(40) NOT NULL DEFAULT N'Home',
        RecipientName NVARCHAR(100) NOT NULL,
        Phone NVARCHAR(20) NULL,
        AddressLine NVARCHAR(250) NOT NULL,
        City NVARCHAR(80) NOT NULL,
        Pincode NVARCHAR(15) NOT NULL,
        IsDefault BIT NOT NULL DEFAULT 0,
        CreatedAt DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
        CONSTRAINT FK_UserAddresses_Users FOREIGN KEY (UserId) REFERENCES dbo.Users(Id) ON DELETE CASCADE
    );
END
GO

IF OBJECT_ID(N'dbo.Reviews', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.Reviews (
        Id INT IDENTITY(1,1) PRIMARY KEY,
        ProductId INT NOT NULL,
        UserId INT NOT NULL,
        Rating INT NOT NULL CHECK (Rating >= 1 AND Rating <= 5),
        Comment NVARCHAR(500) NOT NULL,
        CreatedAt DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
        CONSTRAINT FK_Reviews_Products FOREIGN KEY (ProductId) REFERENCES dbo.Products(Id) ON DELETE CASCADE,
        CONSTRAINT FK_Reviews_Users FOREIGN KEY (UserId) REFERENCES dbo.Users(Id) ON DELETE CASCADE
    );
END
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_UserAddresses_UserId' AND object_id = OBJECT_ID(N'dbo.UserAddresses'))
    CREATE NONCLUSTERED INDEX IX_UserAddresses_UserId ON dbo.UserAddresses (UserId);
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_Reviews_ProductId' AND object_id = OBJECT_ID(N'dbo.Reviews'))
    CREATE NONCLUSTERED INDEX IX_Reviews_ProductId ON dbo.Reviews (ProductId, CreatedAt DESC);
GO

IF OBJECT_ID(N'dbo.UserSessions', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.UserSessions (
        Token NVARCHAR(128) PRIMARY KEY,
        UserId INT NOT NULL,
        CreatedAt DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
        ExpiresAt DATETIME2 NOT NULL,
        CONSTRAINT FK_UserSessions_Users FOREIGN KEY (UserId) REFERENCES dbo.Users(Id) ON DELETE CASCADE
    );
END
GO

IF OBJECT_ID(N'dbo.Orders', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.Orders (
        Id INT IDENTITY(1,1) PRIMARY KEY,
        CustomerName NVARCHAR(100) NOT NULL,
        ShippingAddress NVARCHAR(250) NULL,
        CouponCode NVARCHAR(30) NULL,
        DiscountAmount DECIMAL(10,2) NOT NULL DEFAULT 0 CHECK (DiscountAmount >= 0),
        TotalAmount DECIMAL(10,2) NOT NULL CHECK (TotalAmount >= 0),
        Status NVARCHAR(30) NOT NULL DEFAULT N'Confirmed',
        CreatedAt DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME()
    );
END
GO

IF COL_LENGTH(N'dbo.Orders', N'ShippingAddress') IS NULL
    ALTER TABLE dbo.Orders ADD ShippingAddress NVARCHAR(250) NULL;
IF COL_LENGTH(N'dbo.Orders', N'CouponCode') IS NULL
    ALTER TABLE dbo.Orders ADD CouponCode NVARCHAR(30) NULL;
IF COL_LENGTH(N'dbo.Orders', N'DiscountAmount') IS NULL
    ALTER TABLE dbo.Orders ADD DiscountAmount DECIMAL(10,2) NOT NULL CONSTRAINT DF_Orders_DiscountAmount DEFAULT 0;
IF COL_LENGTH(N'dbo.Orders', N'Status') IS NULL
    ALTER TABLE dbo.Orders ADD Status NVARCHAR(30) NOT NULL CONSTRAINT DF_Orders_Status DEFAULT N'Confirmed';
GO

IF OBJECT_ID(N'dbo.OrderItems', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.OrderItems (
        Id INT IDENTITY(1,1) PRIMARY KEY,
        OrderId INT NOT NULL,
        ProductId INT NULL,
        ProductName NVARCHAR(100) NOT NULL,
        UnitPrice DECIMAL(10,2) NOT NULL,
        Quantity INT NOT NULL CHECK (Quantity > 0),
        CONSTRAINT FK_OrderItems_Orders FOREIGN KEY (OrderId) REFERENCES dbo.Orders(Id) ON DELETE CASCADE,
        CONSTRAINT FK_OrderItems_Products FOREIGN KEY (ProductId) REFERENCES dbo.Products(Id) ON DELETE SET NULL
    );
END
GO

-- ---------------- Indexes ----------------

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_Products_Stock' AND object_id = OBJECT_ID(N'dbo.Products'))
    CREATE NONCLUSTERED INDEX IX_Products_Stock ON dbo.Products (Stock ASC) INCLUDE (Name, Category, Brand, Price, OriginalPrice, Rating, ReviewCount, ImageUrl, IsFeatured);
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_Products_Category' AND object_id = OBJECT_ID(N'dbo.Products'))
    CREATE NONCLUSTERED INDEX IX_Products_Category ON dbo.Products (Category) INCLUDE (Name, Brand, Price, OriginalPrice, Rating, ReviewCount, Stock, ImageUrl, IsFeatured);
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_Orders_CreatedAt' AND object_id = OBJECT_ID(N'dbo.Orders'))
    CREATE NONCLUSTERED INDEX IX_Orders_CreatedAt ON dbo.Orders (CreatedAt DESC) INCLUDE (CustomerName, TotalAmount, Status);
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_OrderItems_OrderId' AND object_id = OBJECT_ID(N'dbo.OrderItems'))
    CREATE NONCLUSTERED INDEX IX_OrderItems_OrderId ON dbo.OrderItems (OrderId) INCLUDE (ProductId, ProductName, UnitPrice, Quantity);
GO

-- ---------------- Seed 37 Products across 7 Categories ----------------

DECLARE @Catalog TABLE (
    Name NVARCHAR(100),
    Category NVARCHAR(50),
    Brand NVARCHAR(60),
    Price DECIMAL(10,2),
    OriginalPrice DECIMAL(10,2),
    Rating DECIMAL(2,1),
    ReviewCount INT,
    Stock INT,
    ImageUrl NVARCHAR(300),
    Description NVARCHAR(500),
    IsFeatured BIT
);

INSERT INTO @Catalog VALUES
    -- Accessories (7 existing + 1 new = 8)
    (N'Wireless Mouse',             N'Accessories',      N'Logitech',  1499.00,  2295.00, 4.5, 4821, 25, N'/images/wireless-mouse.jpg',      N'Ergonomic sculpted wireless mouse with 2.4GHz nano receiver, silent clicks, and 18-month battery life.', 1),
    (N'Mechanical Keyboard',        N'Accessories',      N'Keychron',  5499.00,  7999.00, 4.7, 2190, 15, N'/images/mechanical-keyboard.jpg', N'Compact 65% hot-swappable mechanical keyboard with tactile switches, aluminum frame, and dual-mode Bluetooth.', 1),
    (N'USB-C Hub',                  N'Accessories',      N'Anker',     2499.00,  3999.00, 4.4, 1654, 30, N'/images/usb-c-hub.jpg',           N'7-in-1 aluminum USB-C adapter featuring 4K HDMI, 100W PD pass-through, SD card reader, and USB 3.0 ports.', 0),
    (N'Laptop Stand',               N'Accessories',      N'Portronics',1799.00,  2999.00, 4.3, 3312, 20, N'/images/laptop-stand.jpg',        N'Sturdy anodized aluminum ergonomic riser supporting laptops up to 17 inches with open airflow cooling.', 0),
    (N'Noise-Canceling Headphones', N'Accessories',      N'Sony',     12990.00, 18990.00, 4.8, 5402, 10, N'/images/headphones.jpg',          N'Over-ear active noise-canceling headphones with 40-hour battery, multipoint Bluetooth, and spatial audio.', 1),
    (N'27-inch Monitor',            N'Accessories',      N'Dell',     18999.00, 26500.00, 4.6, 1840,  8, N'/images/monitor.jpg',             N'27-inch QHD IPS ultra-thin bezel display with 99% sRGB color accuracy, 75Hz refresh, and USB-C connectivity.', 0),
    (N'Bose Earphones',             N'Accessories',      N'Bose',     19999.00, 25900.00, 4.7, 940,   6, N'/images/bose-earphones.jpg',      N'Flagship true wireless earbuds with world-class acoustic noise cancellation and sweat-resistant compact case.', 1),
    (N'Pro Gaming Wireless Mouse',  N'Accessories',      N'Razer',     3999.00,  5999.00, 4.6, 1185, 18, N'/images/wireless-mouse.jpg',      N'Ultra-lightweight 58g wireless gaming mouse with 26K DPI optical sensor and low-latency hyperspeed link.', 0),

    -- Mobiles (5)
    (N'Galaxy S25 Ultra',           N'Mobiles',          N'Samsung', 114999.00,134999.00, 4.8, 6240, 12, N'/images/galaxy-s25-ultra.jpg',    N'Titanium flagship smartphone with 200MP quad-camera system, built-in stylus, and 6.9-inch AMOLED 120Hz display.', 1),
    (N'Pixel 9 Pro',                N'Mobiles',          N'Google',   84999.00, 99999.00, 4.7, 3810, 16, N'/images/pixel-9-pro.jpg',         N'AI-powered flagship phone with Tensor G4 chip, studio-grade triple rear camera, and 7 years of OS updates.', 1),
    (N'OnePlus 13 5G',              N'Mobiles',          N'OnePlus',  62999.00, 72999.00, 4.6, 4120, 22, N'/images/galaxy-s25-ultra.jpg',    N'Flagship performance with 100W fast charging, 6000mAh battery, and Hasselblad-tuned triple camera array.', 0),
    (N'Redmi Note 14 Pro+',         N'Mobiles',          N'Xiaomi',   27999.00, 33999.00, 4.4, 8950, 35, N'/images/pixel-9-pro.jpg',         N'Curved 1.5K AMOLED display, IP68 water resistance, 50MP OIS camera, and 90W HyperCharge support.', 1),
    (N'Vivo X200 5G',               N'Mobiles',          N'Vivo',     65999.00, 74999.00, 4.5, 1980, 14, N'/images/galaxy-s25-ultra.jpg',    N'ZEISS optics portrait flagship with ultra-bright display, slim glass design, and flagship Dimensity processor.', 0),

    -- TVs (5)
    (N'55-inch 4K Smart TV',        N'TVs',              N'Sony',     48999.00, 74900.00, 4.6, 2740,  9, N'/images/smart-tv-55.jpg',         N'4K HDR Google TV with Dolby Vision, X1 picture processor, crisp upscaling, and bezel-less slim design.', 1),
    (N'65-inch OLED TV',            N'TVs',              N'LG',      134999.00,179990.00, 4.9, 1320,  5, N'/images/oled-tv-65.jpg',          N'Self-lit 4K OLED evo panel delivering infinite contrast, 120Hz gaming VRR, and Dolby Atmos surround sound.', 1),
    (N'43-inch Full HD Smart TV',   N'TVs',              N'Samsung',  24999.00, 36900.00, 4.4, 5180, 18, N'/images/smart-tv-55.jpg',         N'Crystal 4K vivid display with PurColor, voice assistant remote, and built-in smart streaming hub.', 0),
    (N'50-inch QLED 4K TV',         N'TVs',              N'TCL',      31999.00, 49990.00, 4.3, 2110, 13, N'/images/oled-tv-65.jpg',          N'Quantum dot color brilliance with HDR10+, Game Master 120Hz accelerator, and sleek metallic stand.', 0),
    (N'75-inch Mini LED Smart TV',  N'TVs',              N'Hisense', 109999.00,159990.00, 4.7, 490,   4, N'/images/oled-tv-65.jpg',          N'Cinema-scale Mini LED panel with 1000+ local dimming zones, 144Hz panel, and integrated subwoofer.', 0),

    -- AC's (5)
    (N'1.5 Ton Split Inverter AC',  N'AC''s',            N'Daikin',   37490.00, 52000.00, 4.6, 3680,  7, N'/images/split-ac.jpg',            N'5-star inverter split AC with Neo Swing compressor, PM 2.5 filter, Coanda airflow, and ultra-quiet operation.', 1),
    (N'1 Ton Window AC',            N'AC''s',            N'Voltas',   25990.00, 36990.00, 4.2, 2410, 11, N'/images/window-ac.jpg',           N'Compact copper-condenser window AC engineered for rapid cooling up to 50°C ambient temperature.', 0),
    (N'2 Ton 5-Star Split AC',      N'AC''s',            N'LG',       49990.00, 69990.00, 4.5, 1190,  6, N'/images/split-ac.jpg',            N'AI Convertible 6-in-1 Dual Inverter split AC ideal for large living rooms with ocean-black protection.', 1),
    (N'1.5 Ton 3-Star Split AC',    N'AC''s',            N'Blue Star',32490.00, 44990.00, 4.3, 1875, 14, N'/images/split-ac.jpg',            N'Turbo cool inverter AC with smart Wi-Fi readiness, anti-corrosive fins, and energy-saver sleep mode.', 0),
    (N'1.5 Ton Window Inverter AC', N'AC''s',            N'Hitachi',  31490.00, 42900.00, 4.4, 830,   9, N'/images/window-ac.jpg',           N'High-efficiency window inverter AC with auto filter-clean alert and 100% grooved copper tubing.', 0),

    -- Refrigerators (5)
    (N'260L Frost-Free Fridge',     N'Refrigerators',    N'Samsung',  26990.00, 34990.00, 4.5, 4290,  8, N'/images/fridge-260.svg',          N'Digital inverter frost-free double-door fridge with Twin Cooling Plus and convertible freezer mode.', 1),
    (N'340L Double Door Fridge',    N'Refrigerators',    N'LG',       36490.00, 46990.00, 4.6, 2650,  6, N'/images/fridge-340.svg',          N'Smart inverter matte charcoal refrigerator with DoorCooling+, Auto Smart Connect, and toughened glass shelves.', 1),
    (N'192L Single Door Fridge',    N'Refrigerators',    N'Whirlpool',14990.00, 19500.00, 4.3, 6120, 19, N'/images/fridge-260.svg',          N'Compact direct-cool refrigerator with insulated capillary tech offering up to 9 hours cooling retention.', 0),
    (N'431L Side-by-Side Fridge',   N'Refrigerators',    N'Bosch',    54990.00, 72000.00, 4.7, 740,   4, N'/images/fridge-340.svg',          N'Premium multi-airflow side-by-side fridge with VitaFresh zones, super cooling, and sleek recessed handles.', 0),
    (N'285L Convertible Fridge',    N'Refrigerators',    N'Haier',    29490.00, 38990.00, 4.4, 1530, 10, N'/images/fridge-260.svg',          N'5-in-1 convertible double-door refrigerator with 1-hour icing tech and stabilizer-free operation.', 0),

    -- Washing Machines (5)
    (N'7kg Front Load Washer',      N'Washing Machines', N'Bosch',    31990.00, 43990.00, 4.7, 3190,  9, N'/images/washer-front-7kg.svg',    N'German-engineered 7kg front-load washer with in-built heater, Hygiene Steam, and EcoSilence drive motor.', 1),
    (N'8kg Top Load Washer',        N'Washing Machines', N'Samsung',  20990.00, 27500.00, 4.4, 5410, 12, N'/images/washer-top-8kg.svg',      N'Ecobubble fully automatic top-load machine with soft-closing glass lid and digital inverter motor.', 0),
    (N'6.5kg Top Load Washer',      N'Washing Machines', N'LG',       17490.00, 23990.00, 4.3, 4720, 15, N'/images/washer-top-8kg.svg',      N'Smart Inverter TurboDrum washer designed for tough stain removal and low water consumption.', 0),
    (N'8kg AI Front Load Washer',   N'Washing Machines', N'IFB',      35990.00, 47990.00, 4.6, 1890,  7, N'/images/washer-front-7kg.svg',    N'Neural-network AI front-load washer with 9 swirl wash, Aqua Energie water softener, and Wi-Fi control.', 1),
    (N'9kg Washer Dryer Combo',     N'Washing Machines', N'Siemens',  58990.00, 74990.00, 4.8, 410,   3, N'/images/washer-front-7kg.svg',    N'All-in-one wash & dry front-loader with speedPack L, allergen removal, and ultra-quiet 1400 RPM spin.', 0),

    -- Fans (5)
    (N'BLDC Ceiling Fan',           N'Fans',             N'Atomberg',  3299.00,  4999.00, 4.6, 7840, 35, N'/images/bldc-ceiling-fan.svg',    N'Energy-saving 28W BLDC ceiling fan with smart IR remote, boost mode, and inverter-friendly silent motor.', 1),
    (N'High-Speed Pedestal Fan',    N'Fans',             N'Havells',   2799.00,  3999.00, 4.3, 3120, 22, N'/images/pedestal-fan.svg',        N'Aerodynamic 400mm pedestal fan with wide oscillation, thermal overload protection, and telescopic height.', 0),
    (N'Silent Smart Ceiling Fan',   N'Fans',             N'Orient',    3999.00,  5699.00, 4.5, 2260, 28, N'/images/bldc-ceiling-fan.svg',    N'Whisper-quiet matte finish ceiling fan with app control, timer scheduling, and 65% power savings.', 0),
    (N'Heavy Duty Tower Fan',       N'Fans',             N'Bajaj',     3499.00,  4990.00, 4.2, 1640, 17, N'/images/pedestal-fan.svg',        N'Slim space-saving high-airflow fan ideal for bedrooms and study corners with 3-speed rotary control.', 0),
    (N'Anti-Dust 1200mm Fan',       N'Fans',             N'Crompton',  2599.00,  3699.00, 4.4, 4890, 30, N'/images/bldc-ceiling-fan.svg',    N'Nano-polymer anti-dust coated blades with high air delivery and durable double ball bearing motor.', 0);

-- Update existing matching products with rich INR catalog metadata
UPDATE p
SET p.Category = c.Category,
    p.Brand = c.Brand,
    p.Price = c.Price,
    p.OriginalPrice = c.OriginalPrice,
    p.Rating = c.Rating,
    p.ReviewCount = c.ReviewCount,
    p.ImageUrl = COALESCE(NULLIF(p.ImageUrl, N''), c.ImageUrl),
    p.Description = c.Description,
    p.IsFeatured = c.IsFeatured
FROM dbo.Products p
INNER JOIN @Catalog c ON p.Name = c.Name;

-- Insert any missing products from the catalog
INSERT INTO dbo.Products (Name, Category, Brand, Price, OriginalPrice, Rating, ReviewCount, Stock, ImageUrl, Description, IsFeatured)
SELECT c.Name, c.Category, c.Brand, c.Price, c.OriginalPrice, c.Rating, c.ReviewCount, c.Stock, c.ImageUrl, c.Description, c.IsFeatured
FROM @Catalog c
WHERE NOT EXISTS (SELECT 1 FROM dbo.Products p WHERE p.Name = c.Name);
GO

-- Ensure orders have realistic status & shipping address
UPDATE dbo.Orders
SET ShippingAddress = COALESCE(NULLIF(ShippingAddress, N''), N'42 MG Road, Indiranagar, Bengaluru 560038'),
    Status = CASE WHEN Id % 2 = 0 THEN N'Delivered' ELSE N'Shipped' END
WHERE ShippingAddress IS NULL OR ShippingAddress = N'';
GO
