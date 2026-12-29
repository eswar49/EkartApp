using EkartApi.Data;
using EkartApi.Models;
using Microsoft.AspNetCore.Mvc;

namespace EkartApi.Controllers;

[ApiController]
[Route("api/[controller]")]
public class ProfileController(ShoppingRepository repo, AuthRepository authRepo) : ControllerBase
{
    private async Task<UserDto?> GetCurrentUserAsync()
        => await authRepo.GetUserByTokenAsync(AuthRepository.ExtractBearerToken(Request));

    [HttpGet]
    public async Task<ActionResult<UserDto>> GetProfile()
    {
        var user = await GetCurrentUserAsync();
        return user is null ? Unauthorized(new { message = "Please sign in." }) : Ok(user);
    }

    [HttpPut]
    public async Task<ActionResult<UserDto>> UpdateProfile([FromBody] UpdateProfileRequest request)
    {
        var user = await GetCurrentUserAsync();
        if (user is null) return Unauthorized(new { message = "Please sign in." });

        var updated = await authRepo.UpdateProfileAsync(user.Id, request);
        return updated is null ? NotFound() : Ok(updated);
    }

    [HttpGet("addresses")]
    public async Task<ActionResult<List<UserAddress>>> GetAddresses()
    {
        var user = await GetCurrentUserAsync();
        if (user is null) return Unauthorized(new { message = "Please sign in." });
        return Ok(await repo.GetAddressesAsync(user.Id));
    }

    [HttpPost("addresses")]
    public async Task<ActionResult<UserAddress>> AddAddress([FromBody] AddressRequest request)
    {
        var user = await GetCurrentUserAsync();
        if (user is null) return Unauthorized(new { message = "Please sign in." });
        return Ok(await repo.CreateAddressAsync(user.Id, request));
    }

    [HttpPut("addresses/{id:int}")]
    public async Task<IActionResult> UpdateAddress(int id, [FromBody] AddressRequest request)
    {
        var user = await GetCurrentUserAsync();
        if (user is null) return Unauthorized(new { message = "Please sign in." });

        var ok = await repo.UpdateAddressAsync(user.Id, id, request);
        return ok ? NoContent() : NotFound();
    }

    [HttpPut("addresses/{id:int}/default")]
    public async Task<IActionResult> SetDefault(int id)
    {
        var user = await GetCurrentUserAsync();
        if (user is null) return Unauthorized(new { message = "Please sign in." });

        var ok = await repo.SetDefaultAddressAsync(user.Id, id);
        return ok ? NoContent() : NotFound();
    }

    [HttpDelete("addresses/{id:int}")]
    public async Task<IActionResult> DeleteAddress(int id)
    {
        var user = await GetCurrentUserAsync();
        if (user is null) return Unauthorized(new { message = "Please sign in." });

        var ok = await repo.DeleteAddressAsync(user.Id, id);
        return ok ? NoContent() : NotFound();
    }
}
