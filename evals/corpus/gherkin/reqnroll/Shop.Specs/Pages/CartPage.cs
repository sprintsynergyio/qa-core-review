using OpenQA.Selenium;

namespace Shop.Specs.Pages;

public class CartPage
{
    private readonly IWebDriver _driver;

    public CartPage(IWebDriver driver)
    {
        _driver = driver;
    }

    public void Add(string product)
    {
        var id = "add-to-cart-" + product.ToLowerInvariant().Replace(' ', '-');
        _driver.FindElement(By.Id(id)).Click();
    }

    public int BadgeCount()
    {
        var badges = _driver.FindElements(By.ClassName("shopping_cart_badge"));
        return badges.Count == 0 ? 0 : int.Parse(badges[0].Text);
    }

    public void Open() => _driver.FindElement(By.ClassName("shopping_cart_link")).Click();

    public IReadOnlyList<string> Items() => _driver.FindElements(By.ClassName("inventory_item_name")).Select(item => item.Text).ToList();
}
