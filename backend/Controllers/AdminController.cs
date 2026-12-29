using EkartApi.Data;
using EkartApi.Models;
using Microsoft.AspNetCore.Mvc;

namespace EkartApi.Controllers;

[ApiController]
[Route("api/[controller]")]
public class AdminController(ShoppingRepository repo, AuthRepository authRepo) : ControllerBase
{
    private async Task<ActionResult<UserDto>?> AuthorizeAdminAsync()
    {
        var user = await authRepo.GetUserByTokenAsync(AuthRepository.ExtractBearerToken(Request));
        if (user is null)
            return Unauthorized(new { message = "Please sign in as an Admin." });

        if (!user.Role.Equals("Admin", StringComparison.OrdinalIgnoreCase))
            return StatusCode(StatusCodes.Status403Forbidden, new { message = "Admin access required." });

        return user;
    }

    [HttpGet("users")]
    public async Task<ActionResult<List<UserDto>>> GetUsers()
    {
        var auth = await AuthorizeAdminAsync();
        if (auth?.Value is null) return auth!.Result!;
        return Ok(await authRepo.GetAllUsersAsync());
    }

    [HttpPut("users/{id:int}/role")]
    public async Task<IActionResult> UpdateRole(int id, [FromBody] UpdateRoleRequest request)
    {
        var auth = await AuthorizeAdminAsync();
        if (auth?.Value is null) return auth!.Result!;

        var (ok, error) = await authRepo.UpdateUserRoleAsync(id, request.Role);
        if (!ok) return BadRequest(new { message = error });
        return NoContent();
    }

    [HttpGet("orders")]
    public async Task<ActionResult<List<Order>>> GetOrders()
    {
        var auth = await AuthorizeAdminAsync();
        if (auth?.Value is null) return auth!.Result!;
        return Ok(await repo.GetOrdersAsync());
    }

    [HttpPut("orders/{id:int}/status")]
    public async Task<IActionResult> UpdateOrderStatus(int id, [FromBody] UpdateOrderStatusRequest request)
    {
        var auth = await AuthorizeAdminAsync();
        if (auth?.Value is null) return auth!.Result!;

        var (ok, error) = await repo.UpdateOrderStatusAsync(id, request.Status);
        if (!ok) return BadRequest(new { message = error });
        return NoContent();
    }

    [HttpGet("products")]
    public async Task<ActionResult<List<Product>>> GetProducts()
    {
        var auth = await AuthorizeAdminAsync();
        if (auth?.Value is null) return auth!.Result!;
        return Ok(await repo.GetProductsAsync());
    }
}
