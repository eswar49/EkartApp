using EkartApi.Data;
using EkartApi.Models;
using Microsoft.AspNetCore.Mvc;

namespace EkartApi.Controllers;

[ApiController]
[Route("api/[controller]")]
public class ProductsController(ShoppingRepository repo, AuthRepository authRepo) : ControllerBase
{
    private async Task<UserDto?> GetCurrentUserAsync()
        => await authRepo.GetUserByTokenAsync(AuthRepository.ExtractBearerToken(Request));

    [HttpGet]
    public async Task<ActionResult<List<Product>>> GetAll([FromQuery] string? category = null)
        => Ok(await repo.GetProductsAsync(category));

    [HttpGet("{id:int}")]
    public async Task<ActionResult<Product>> GetById(int id)
    {
        var product = await repo.GetProductByIdAsync(id);
        return product is null ? NotFound() : Ok(product);
    }

    // Strictly Seller only — Customers (and Admins) cannot add products
    [HttpPost]
    public async Task<ActionResult<Product>> Create([FromBody] ProductRequest request)
    {
        var user = await GetCurrentUserAsync();
        if (user is null)
            return Unauthorized(new { message = "Please sign in as a Seller to add products." });

        if (!user.Role.Equals("Seller", StringComparison.OrdinalIgnoreCase))
            return StatusCode(StatusCodes.Status403Forbidden, new { message = "Only registered Sellers can add products." });

        var created = await repo.CreateProductAsync(request, user.Id, user.FullName);
        return CreatedAtAction(nameof(GetById), new { id = created.Id }, created);
    }

    // Seller (own products) or Admin (moderation)
    [HttpPut("{id:int}")]
    public async Task<IActionResult> Update(int id, [FromBody] ProductRequest request)
    {
        var user = await GetCurrentUserAsync();
        if (user is null)
            return Unauthorized(new { message = "Please sign in to edit products." });

        var (ok, forbidden, notFound) = await repo.UpdateProductAsync(id, request, user);
        if (notFound) return NotFound();
        if (forbidden) return StatusCode(StatusCodes.Status403Forbidden, new { message = "You can only edit your own products." });
        return ok ? NoContent() : BadRequest();
    }

    // Seller (own products) or Admin (moderation)
    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id)
    {
        var user = await GetCurrentUserAsync();
        if (user is null)
            return Unauthorized(new { message = "Please sign in to delete products." });

        var (ok, forbidden, notFound) = await repo.DeleteProductAsync(id, user);
        if (notFound) return NotFound();
        if (forbidden) return StatusCode(StatusCodes.Status403Forbidden, new { message = "You can only delete your own products." });
        return ok ? NoContent() : BadRequest();
    }

    // ---------------- Reviews ----------------

    [HttpGet("{id:int}/reviews")]
    public async Task<ActionResult<List<ProductReview>>> GetReviews(int id)
        => Ok(await repo.GetReviewsAsync(id));

    [HttpPost("{id:int}/reviews")]
    public async Task<IActionResult> AddReview(int id, [FromBody] ReviewRequest request)
    {
        var user = await GetCurrentUserAsync();
        if (user is null)
            return Unauthorized(new { message = "Please sign in or register to post a review." });

        var (review, newRating, newCount, error) = await repo.AddReviewAsync(id, user, request);
        if (review is null)
            return BadRequest(new { message = error });

        return Ok(new { review, rating = newRating, reviewCount = newCount });
    }
}
