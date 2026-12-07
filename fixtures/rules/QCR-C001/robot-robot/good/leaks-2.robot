*** Test Cases ***
Starts a browser 2
    Open Browser    https://www.saucedemo.com/inventory.html    chrome
    Title Should Be    Swag Labs 2
    [Teardown]    Close Shop

*** Keywords ***
Close Shop
    Capture Page Screenshot
    Close All Browsers
