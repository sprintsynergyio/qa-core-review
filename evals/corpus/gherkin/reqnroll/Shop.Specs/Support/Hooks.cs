using OpenQA.Selenium;
using OpenQA.Selenium.Chrome;
using Reqnroll;
using Reqnroll.BoDi;

namespace Shop.Specs.Support;

[Binding]
public class Hooks
{
    private readonly IObjectContainer _container;

    public Hooks(IObjectContainer container)
    {
        _container = container;
    }

    [BeforeScenario]
    public void StartBrowser()
    {
        var options = new ChromeOptions();
        options.AddArgument("--headless=new");
        _container.RegisterInstanceAs<IWebDriver>(new ChromeDriver(options));
    }

    [AfterScenario]
    public void StopBrowser()
    {
        _container.Resolve<IWebDriver>().Quit();
    }
}
