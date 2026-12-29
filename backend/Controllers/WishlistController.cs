using EkartApi.Data;
using EkartApi.Models;
using Microsoft.AspNetCore.Mvc;

namespace EkartApi.Controllers;

[ApiController]
[Route("api/[controller]")]
public class WishlistController(ShoppingRepository repo) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<List<Product>>> Get()
        => Ok(await repo.GetWishlistAsync());

    [HttpPost("{productId:int}")]
    public async Task<IActionResult> Toggle(int productId)
    {
        var added = await repo.ToggleWishlistAsync(productId);
        return Ok(new { productId, inWishlist = added });
    }

    [HttpDelete("{productId:int}")]
    public async Task<IActionResult> Remove(int productId)
    {
        await repo.RemoveFromWishlistAsync(productId);
        return NoContent();
    }
}
