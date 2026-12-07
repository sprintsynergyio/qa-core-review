*** Settings ***
Test Template    Open The Product Page

*** Test Cases ***    PRODUCT
Backpack page opens    sauce-labs-backpack    # expect: QCR-A001

*** Keywords ***
Open The Product Page
    [Arguments]    ${product}
    Go To    https://www.saucedemo.com/inventory-item.html?id=${product}
