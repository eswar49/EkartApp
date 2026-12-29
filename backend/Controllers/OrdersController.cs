using EkartApi.Data;
using EkartApi.Models;
using Microsoft.AspNetCore.Mvc;

namespace EkartApi.Controllers;

[ApiController]
[Route("api/[controller]")]
public class OrdersController(ShoppingRepository repo, AuthRepository authRepo) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<List<Order>>> GetAll()
        => Ok(await repo.GetOrdersAsync());

    [HttpPost]
    public async Task<ActionResult<Order>> PlaceOrder([FromBody] PlaceOrderRequest request)
    {
        var user = await authRepo.GetUserByTokenAsync(AuthRepository.ExtractBearerToken(Request));
        if (user is null)
            return Unauthorized(new { message = "Only registered members can buy products. Please register or sign in to place your order." });

        if (string.IsNullOrWhiteSpace(request.CustomerName))
            request.CustomerName = user.FullName;

        var (order, error) = await repo.PlaceOrderAsync(request);
        if (order is null)
            return BadRequest(new { message = error });

        return Ok(order);
    }
}
