*** Settings ***
Resource          ../../resources/common.resource
Suite Setup       Open Shop And Log In
Suite Teardown    Close Shop

*** Test Cases ***
Backpack Price
    [Template]    Price Of Item Should Be
    Sauce Labs Backpack    $29.99

Bike Light And Shirt Prices
    [Template]    Price Of Item Should Be
    Sauce Labs Bike Light      $9.99
    Sauce Labs Bolt T-Shirt    $15.99

Onesie Price Is Read
    [Template]    Read Price Of Item
    Sauce Labs Onesie

Jacket And Red Shirt Prices
    [Template]    Price Of Item Should Be
    Sauce Labs Fleece Jacket             $49.99
    Test.allTheThings() T-Shirt (Red)    $15.99

Prices Are Sorted
    [Template]    NONE
    Sort Products By    lohi
    First Price Should Be    $7.99

*** Keywords ***
Price Of Item Should Be
    [Arguments]    ${name}    ${price}
    ${actual}=    Get Text    xpath=//div[text()="${name}"]/following::div[@data-test="inventory-item-price"]
    Should Be Equal    ${actual}    ${price}

Read Price Of Item
    [Arguments]    ${name}
    ${actual}=    Get Text    xpath=//div[text()="${name}"]/following::div[@data-test="inventory-item-price"]
    Log    ${actual}
