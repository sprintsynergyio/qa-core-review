using TechTalk.SpecFlow;

namespace Shop.Specs.Steps;

[Binding]
public class LegacySteps
{
    [Given(@"the shop is open")]
    public void GivenTheShopIsOpen()
    {
    }

    [Then(@"the invoice is printed")]
    public void ThenTheInvoiceIsPrinted()
    {
        throw new PendingStepException();
    }
}
