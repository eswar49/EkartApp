using EkartApi.Data;
using EkartApi.Models;
using Microsoft.AspNetCore.Mvc;

namespace EkartApi.Controllers;

[ApiController]
[Route("api/[controller]")]
public class AuthController(AuthRepository authRepo) : ControllerBase
{
    [HttpPost("register")]
    public async Task<ActionResult<AuthResponse>> Register([FromBody] RegisterRequest request)
    {
        var (auth, error) = await authRepo.RegisterAsync(request);
        if (auth is null)
            return BadRequest(new { message = error });

        return Ok(auth);
    }

    [HttpPost("login")]
    public async Task<ActionResult<AuthResponse>> Login([FromBody] LoginRequest request)
    {
        var (auth, error) = await authRepo.LoginAsync(request);
        if (auth is null)
            return Unauthorized(new { message = error });

        return Ok(auth);
    }

    [HttpGet("me")]
    public async Task<ActionResult<UserDto>> Me()
    {
        var token = AuthRepository.ExtractBearerToken(Request);
        var user = await authRepo.GetUserByTokenAsync(token);
        return user is null ? Unauthorized(new { message = "Not signed in." }) : Ok(user);
    }

    [HttpPost("logout")]
    public async Task<IActionResult> Logout()
    {
        var token = AuthRepository.ExtractBearerToken(Request);
        await authRepo.LogoutAsync(token);
        return NoContent();
    }
}
