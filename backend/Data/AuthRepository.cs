using System.Data;
using EkartApi.Models;
using EkartApi.Services;
using Microsoft.Data.SqlClient;

namespace EkartApi.Data;

public class AuthRepository
{
    private static readonly HashSet<string> ValidRoles = new(StringComparer.OrdinalIgnoreCase)
    {
        "Customer", "Seller", "Admin"
    };

    private readonly string _connectionString;

    public AuthRepository(IConfiguration configuration)
    {
        _connectionString = configuration.GetConnectionString("ShoppingDB")
            ?? throw new InvalidOperationException("Connection string 'ShoppingDB' not found.");
    }

    private SqlConnection CreateConnection() => new(_connectionString);

    public async Task EnsureSeedAccountsAsync()
    {
        await using var conn = CreateConnection();
        await conn.OpenAsync();

        // Ensure Admin & Seller demo accounts exist
        await EnsureUserAsync(conn, "Ekart Admin", "admin@ekart.local", "9000000001", "Admin", "Admin@123");
        var sellerId = await EnsureUserAsync(conn, "Ekart Official Seller", "seller@ekart.local", "9000000002", "Seller", "Seller@123");

        // Assign existing unowned products to the default Seller account
        await using var assignCmd = new SqlCommand(
            "UPDATE dbo.Products SET SellerId = @SellerId WHERE SellerId IS NULL;", conn);
        assignCmd.Parameters.Add("@SellerId", SqlDbType.Int).Value = sellerId;
        await assignCmd.ExecuteNonQueryAsync();
    }

    private static async Task<int> EnsureUserAsync(
        SqlConnection conn, string fullName, string email, string phone, string role, string password)
    {
        await using (var findCmd = new SqlCommand("SELECT Id FROM dbo.Users WHERE Email = @Email;", conn))
        {
            findCmd.Parameters.Add("@Email", SqlDbType.NVarChar, 150).Value = email;
            var existing = await findCmd.ExecuteScalarAsync();
            if (existing is not null)
                return Convert.ToInt32(existing);
        }

        const string insertSql = """
            INSERT INTO dbo.Users (FullName, Email, Phone, Role, PasswordHash)
            OUTPUT INSERTED.Id
            VALUES (@FullName, @Email, @Phone, @Role, @PasswordHash);
            """;

        await using var cmd = new SqlCommand(insertSql, conn);
        cmd.Parameters.Add("@FullName", SqlDbType.NVarChar, 100).Value = fullName;
        cmd.Parameters.Add("@Email", SqlDbType.NVarChar, 150).Value = email;
        cmd.Parameters.Add("@Phone", SqlDbType.NVarChar, 20).Value = phone;
        cmd.Parameters.Add("@Role", SqlDbType.NVarChar, 20).Value = role;
        cmd.Parameters.Add("@PasswordHash", SqlDbType.NVarChar, 256).Value = PasswordHasher.Hash(password);
        return Convert.ToInt32(await cmd.ExecuteScalarAsync());
    }

    public async Task<(AuthResponse? Auth, string? Error)> RegisterAsync(RegisterRequest req)
    {
        var email = req.Email.Trim().ToLowerInvariant();
        var fullName = req.FullName.Trim();
        var phone = string.IsNullOrWhiteSpace(req.Phone) ? null : req.Phone.Trim();
        // Public registration allows Customer or Seller only (Admin accounts must be assigned by an Admin)
        var role = string.Equals(req.Role?.Trim(), "Seller", StringComparison.OrdinalIgnoreCase)
            ? "Seller"
            : "Customer";
        var hash = PasswordHasher.Hash(req.Password);

        await using var conn = CreateConnection();
        await conn.OpenAsync();

        await using (var checkCmd = new SqlCommand("SELECT COUNT(1) FROM dbo.Users WHERE Email = @Email;", conn))
        {
            checkCmd.Parameters.Add("@Email", SqlDbType.NVarChar, 150).Value = email;
            if (Convert.ToInt32(await checkCmd.ExecuteScalarAsync()) > 0)
                return (null, "An account with this email already exists. Please sign in.");
        }

        UserDto user;
        const string insertSql = """
            INSERT INTO dbo.Users (FullName, Email, Phone, Role, PasswordHash)
            OUTPUT INSERTED.Id, INSERTED.FullName, INSERTED.Email, INSERTED.Phone, INSERTED.Role, INSERTED.CreatedAt
            VALUES (@FullName, @Email, @Phone, @Role, @PasswordHash);
            """;

        await using (var insertCmd = new SqlCommand(insertSql, conn))
        {
            insertCmd.Parameters.Add("@FullName", SqlDbType.NVarChar, 100).Value = fullName;
            insertCmd.Parameters.Add("@Email", SqlDbType.NVarChar, 150).Value = email;
            insertCmd.Parameters.Add("@Phone", SqlDbType.NVarChar, 20).Value = phone is null ? DBNull.Value : phone;
            insertCmd.Parameters.Add("@Role", SqlDbType.NVarChar, 20).Value = role;
            insertCmd.Parameters.Add("@PasswordHash", SqlDbType.NVarChar, 256).Value = hash;

            await using var reader = await insertCmd.ExecuteReaderAsync();
            await reader.ReadAsync();
            user = new UserDto
            {
                Id = reader.GetInt32(0),
                FullName = reader.GetString(1),
                Email = reader.GetString(2),
                Phone = reader.IsDBNull(3) ? null : reader.GetString(3),
                Role = reader.GetString(4),
                CreatedAt = reader.GetDateTime(5)
            };
        }

        var token = await CreateSessionAsync(conn, user.Id);
        return (new AuthResponse { Token = token, User = user }, null);
    }

    public async Task<(AuthResponse? Auth, string? Error)> LoginAsync(LoginRequest req)
    {
        var email = req.Email.Trim().ToLowerInvariant();

        await using var conn = CreateConnection();
        await conn.OpenAsync();

        UserDto? user = null;
        string? storedHash = null;

        const string sql = """
            SELECT Id, FullName, Email, Phone, Role, PasswordHash, CreatedAt
            FROM dbo.Users
            WHERE Email = @Email;
            """;

        await using (var cmd = new SqlCommand(sql, conn))
        {
            cmd.Parameters.Add("@Email", SqlDbType.NVarChar, 150).Value = email;
            await using var reader = await cmd.ExecuteReaderAsync();
            if (await reader.ReadAsync())
            {
                user = new UserDto
                {
                    Id = reader.GetInt32(0),
                    FullName = reader.GetString(1),
                    Email = reader.GetString(2),
                    Phone = reader.IsDBNull(3) ? null : reader.GetString(3),
                    Role = reader.GetString(4),
                    CreatedAt = reader.GetDateTime(6)
                };
                storedHash = reader.GetString(5);
            }
        }

        if (user is null || storedHash is null || !PasswordHasher.Verify(req.Password, storedHash))
            return (null, "Invalid email or password.");

        var token = await CreateSessionAsync(conn, user.Id);
        return (new AuthResponse { Token = token, User = user }, null);
    }

    public async Task<UserDto?> GetUserByTokenAsync(string? token)
    {
        if (string.IsNullOrWhiteSpace(token)) return null;

        await using var conn = CreateConnection();
        await conn.OpenAsync();

        const string sql = """
            SELECT u.Id, u.FullName, u.Email, u.Phone, u.Role, u.CreatedAt
            FROM dbo.UserSessions s
            INNER JOIN dbo.Users u ON u.Id = s.UserId
            WHERE s.Token = @Token AND s.ExpiresAt > SYSUTCDATETIME();
            """;

        await using var cmd = new SqlCommand(sql, conn);
        cmd.Parameters.Add("@Token", SqlDbType.NVarChar, 128).Value = token.Trim();
        await using var reader = await cmd.ExecuteReaderAsync();

        if (!await reader.ReadAsync()) return null;

        return new UserDto
        {
            Id = reader.GetInt32(0),
            FullName = reader.GetString(1),
            Email = reader.GetString(2),
            Phone = reader.IsDBNull(3) ? null : reader.GetString(3),
            Role = reader.GetString(4),
            CreatedAt = reader.GetDateTime(5)
        };
    }

    public async Task<List<UserDto>> GetAllUsersAsync()
    {
        var list = new List<UserDto>();
        const string sql = """
            SELECT Id, FullName, Email, Phone, Role, CreatedAt
            FROM dbo.Users
            ORDER BY Id DESC;
            """;

        await using var conn = CreateConnection();
        await conn.OpenAsync();
        await using var cmd = new SqlCommand(sql, conn);
        await using var reader = await cmd.ExecuteReaderAsync();

        while (await reader.ReadAsync())
        {
            list.Add(new UserDto
            {
                Id = reader.GetInt32(0),
                FullName = reader.GetString(1),
                Email = reader.GetString(2),
                Phone = reader.IsDBNull(3) ? null : reader.GetString(3),
                Role = reader.GetString(4),
                CreatedAt = reader.GetDateTime(5)
            });
        }

        return list;
    }

    public async Task<(bool Ok, string? Error)> UpdateUserRoleAsync(int userId, string role)
    {
        var normalized = role.Trim();
        if (!ValidRoles.Contains(normalized))
            return (false, "Invalid role. Allowed values: Customer, Seller, Admin.");

        normalized = normalized.ToLowerInvariant() switch
        {
            "admin" => "Admin",
            "seller" => "Seller",
            _ => "Customer"
        };

        await using var conn = CreateConnection();
        await conn.OpenAsync();
        await using var cmd = new SqlCommand("UPDATE dbo.Users SET Role = @Role WHERE Id = @Id;", conn);
        cmd.Parameters.Add("@Role", SqlDbType.NVarChar, 20).Value = normalized;
        cmd.Parameters.Add("@Id", SqlDbType.Int).Value = userId;

        return await cmd.ExecuteNonQueryAsync() > 0
            ? (true, null)
            : (false, "User not found.");
    }

    public async Task<UserDto?> UpdateProfileAsync(int userId, UpdateProfileRequest req)
    {
        var fullName = req.FullName.Trim();
        var phone = string.IsNullOrWhiteSpace(req.Phone) ? null : req.Phone.Trim();

        const string sql = """
            UPDATE dbo.Users
            SET FullName = @FullName, Phone = @Phone
            OUTPUT INSERTED.Id, INSERTED.FullName, INSERTED.Email, INSERTED.Phone, INSERTED.Role, INSERTED.CreatedAt
            WHERE Id = @Id;
            """;

        await using var conn = CreateConnection();
        await conn.OpenAsync();
        await using var cmd = new SqlCommand(sql, conn);
        cmd.Parameters.Add("@Id", SqlDbType.Int).Value = userId;
        cmd.Parameters.Add("@FullName", SqlDbType.NVarChar, 100).Value = fullName;
        cmd.Parameters.Add("@Phone", SqlDbType.NVarChar, 20).Value = phone is null ? DBNull.Value : phone;

        await using var reader = await cmd.ExecuteReaderAsync();
        if (!await reader.ReadAsync()) return null;

        return new UserDto
        {
            Id = reader.GetInt32(0),
            FullName = reader.GetString(1),
            Email = reader.GetString(2),
            Phone = reader.IsDBNull(3) ? null : reader.GetString(3),
            Role = reader.GetString(4),
            CreatedAt = reader.GetDateTime(5)
        };
    }

    public async Task LogoutAsync(string? token)
    {
        if (string.IsNullOrWhiteSpace(token)) return;

        await using var conn = CreateConnection();
        await conn.OpenAsync();
        await using var cmd = new SqlCommand("DELETE FROM dbo.UserSessions WHERE Token = @Token;", conn);
        cmd.Parameters.Add("@Token", SqlDbType.NVarChar, 128).Value = token.Trim();
        await cmd.ExecuteNonQueryAsync();
    }

    private static async Task<string> CreateSessionAsync(SqlConnection conn, int userId)
    {
        var token = PasswordHasher.GenerateToken();
        const string sql = """
            INSERT INTO dbo.UserSessions (Token, UserId, ExpiresAt)
            VALUES (@Token, @UserId, DATEADD(DAY, 7, SYSUTCDATETIME()));
            """;
        await using var cmd = new SqlCommand(sql, conn);
        cmd.Parameters.Add("@Token", SqlDbType.NVarChar, 128).Value = token;
        cmd.Parameters.Add("@UserId", SqlDbType.Int).Value = userId;
        await cmd.ExecuteNonQueryAsync();
        return token;
    }

    public static string? ExtractBearerToken(HttpRequest request)
    {
        var header = request.Headers.Authorization.ToString();
        if (string.IsNullOrWhiteSpace(header)) return null;
        if (header.StartsWith("Bearer ", StringComparison.OrdinalIgnoreCase))
            return header["Bearer ".Length..].Trim();
        return null;
    }
}
