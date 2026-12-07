*** Test Cases ***
Clicks with a colon locator 3
    Click Element    id:add-to-cart-3
    Element Should Be Visible    css:[data-test="checkout"]
    Log    name: John
