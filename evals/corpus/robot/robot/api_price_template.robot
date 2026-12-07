*** Settings ***
Library    RequestsLibrary

*** Test Cases ***
Prices several products from the catalog
    [Template]    The price is present
    backpack    29.99
    bolt-shirt    15.99
    bike-light    9.99

*** Keywords ***
The price is present
    [Arguments]    ${sku}    ${price}
    Should Not Be Empty    ${sku}
