using EkartApi.Data;
using EkartApi.Models;
using Microsoft.AspNetCore.Mvc;

namespace EkartApi.Controllers;

[ApiController]
[Route("api/[controller]")]
public class DashboardController(ShoppingRepository repo, AuthRepository authRepo) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<DashboardSummary>> Get()
    {
        var user = await authRepo.GetUserByTokenAsync(AuthRepository.ExtractBearerToken(Request));
        if (user is null)
            return Unauthorized(new { message = "Please sign in as an Admin." });

        if (!user.Role.Equals("Admin", StringComparison.OrdinalIgnoreCase))
            return StatusCode(StatusCodes.Status403Forbidden, new { message = "Admin access required." });

        return Ok(await repo.GetDashboardAsync());
    }
}
