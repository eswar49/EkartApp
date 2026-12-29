# EkartApp

A minimal e-kart web application built with:
- **Database**: SQL Server LocalDB (`ShoppingDB`) — see [ShoppingDB.sql](database/ShoppingDB.sql)
- **Backend**: ASP.NET Core Web API (.NET 10) with **ADO.NET** (`Microsoft.Data.SqlClient`)
- **Frontend**: Angular 22 standalone application

## Database Setup
The `ShoppingDB` database has already been created on `(localdb)\MSSQLLocalDB` with four minimal tables:
- `Products` (`Id`, `Name`, `Price`, `Stock`)
- `CartItems` (`Id`, `ProductId`, `Quantity`)
- `Orders` (`Id`, `CustomerName`, `TotalAmount`, `CreatedAt`)
- `OrderItems` (`Id`, `OrderId`, `ProductId`, `ProductName`, `UnitPrice`, `Quantity`)

To recreate or re-run the script manually:
```powershell
sqlcmd -S "(localdb)\MSSQLLocalDB" -E -i database\ShoppingDB.sql
```

## Running the Backend (ASP.NET Core + ADO.NET)
```powershell
cd backend
dotnet run
```
API runs at `http://localhost:5109` with endpoints:
- `GET/POST/PUT/DELETE /api/products`
- `GET/POST/PUT/DELETE /api/cart`
- `GET/POST /api/orders`

## Running the Frontend (Angular)
```powershell
cd frontend
npm start
```
Frontend runs at `http://localhost:4200`.
