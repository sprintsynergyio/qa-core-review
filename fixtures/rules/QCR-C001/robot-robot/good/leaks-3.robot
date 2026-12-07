*** Settings ***
Suite Teardown    Run Keywords    Log    done
...               AND    Close All Browsers

*** Test Cases ***
Starts a browser 3
    Open Browser    https://www.saucedemo.com/inventory.html    chrome
    Title Should Be    Swag Labs 3
