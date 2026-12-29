using EkartApi.Data;
using EkartApi.Models;
using Microsoft.AspNetCore.Mvc;

namespace EkartApi.Controllers;

[ApiController]
[Route("api/[controller]")]
public class CartController(ShoppingRepository repo, AuthRepository authRepo) : ControllerBase
{
    private async Task<UserDto?> GetCurrentUserAsync()
        => await authRepo.GetUserByTokenAsync(AuthRepository.ExtractBearerToken(Request));

    [HttpGet]
    public async Task<ActionResult<CartSummary>> Get()
    {
        var user = await GetCurrentUserAsync();
        if (user is null)
            return Ok(new CartSummary());

        return Ok(await repo.GetCartAsync());
    }

    [HttpPost]
    public async Task<ActionResult<CartSummary>> Add([FromBody] CartAddRequest request)
    {
        if (await GetCurrentUserAsync() is null)
            return Unauthorized(new { message = "Only registered members can add products to the cart. Please register or sign in." });

        var (ok, error) = await repo.AddToCartAsync(request.ProductId, request.Quantity);
        if (!ok)
            return BadRequest(new { message = error });

        return Ok(await repo.GetCartAsync());
    }

    [HttpPut("{id:int}")]
    public async Task<ActionResult<CartSummary>> Update(int id, [FromBody] CartUpdateRequest request)
    {
        if (await GetCurrentUserAsync() is null)
            return Unauthorized(new { message = "Please register or sign in to update your cart." });

        var (ok, error) = await repo.UpdateCartItemAsync(id, request.Quantity);
        if (!ok)
            return BadRequest(new { message = error });

        return Ok(await repo.GetCartAsync());
    }

    [HttpDelete("{id:int}")]
    public async Task<ActionResult<CartSummary>> Remove(int id)
    {
        if (await GetCurrentUserAsync() is null)
            return Unauthorized(new { message = "Please register or sign in to manage your cart." });

        await repo.RemoveCartItemAsync(id);
        return Ok(await repo.GetCartAsync());
    }

    [HttpDelete]
    public async Task<IActionResult> Clear()
    {
        if (await GetCurrentUserAsync() is null)
            return Unauthorized(new { message = "Please register or sign in to clear your cart." });

        await repo.ClearCartAsync();
        return NoContent();
    }
}
