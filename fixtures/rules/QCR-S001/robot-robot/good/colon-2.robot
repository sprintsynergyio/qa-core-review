*** Test Cases ***
Clicks with a colon locator 2
    Click Element    id:add-to-cart-2
    Element Should Be Visible    css:[data-test="checkout"]
    Log    name: John
