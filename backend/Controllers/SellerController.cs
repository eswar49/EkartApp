using EkartApi.Data;
using EkartApi.Models;
using Microsoft.AspNetCore.Mvc;

namespace EkartApi.Controllers;

[ApiController]
[Route("api/[controller]")]
public class SellerController(ShoppingRepository repo, AuthRepository authRepo) : ControllerBase
{
    private async Task<ActionResult<UserDto>?> AuthorizeSellerAsync()
    {
        var user = await authRepo.GetUserByTokenAsync(AuthRepository.ExtractBearerToken(Request));
        if (user is null)
            return Unauthorized(new { message = "Please sign in as a Seller." });

        if (!user.Role.Equals("Seller", StringComparison.OrdinalIgnoreCase))
            return StatusCode(StatusCodes.Status403Forbidden, new { message = "Seller access required." });

        return user;
    }

    [HttpGet("summary")]
    public async Task<ActionResult<SellerSummary>> GetSummary()
    {
        var userResult = await AuthorizeSellerAsync();
        if (userResult?.Value is null) return userResult!.Result!;
        return Ok(await repo.GetSellerSummaryAsync(userResult.Value.Id));
    }

    [HttpGet("products")]
    public async Task<ActionResult<List<Product>>> GetProducts()
    {
        var userResult = await AuthorizeSellerAsync();
        if (userResult?.Value is null) return userResult!.Result!;
        return Ok(await repo.GetSellerProductsAsync(userResult.Value.Id));
    }
}
