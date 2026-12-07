*** Test Cases ***
Clicks with a colon locator 1
    Click Element    id:add-to-cart-1
    Element Should Be Visible    css:[data-test="checkout"]
    Log    name: John
