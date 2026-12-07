*** Settings ***
Library    SeleniumLibrary
Resource    ../resources/pages.resource
Test Tags    smoke    checkout
Test Setup    Open The Shop
Test Teardown    Close Browser
Suite Setup    Start The Suite
Suite Teardown    Stop The Suite

*** Test Cases ***
User can check out
    [Tags]    robot:skip
    Go To    https://www.saucedemo.com
    Sleep    2s
    Click Element    xpath=/html/body/div/div[1]/button
    Click Element    css=.inventory_item
    Click Element    id=login-button
    Click Element    name=user-name
    Click Element    class=btn_primary
    Click Element    link=About
    Click Element    tag=button
    Should Be Equal    ${total}    32.39
    Should Be Equal As Strings    ${label}    Total
    Should Not Be Equal    ${total}    0
    Should Be    ${status}    ready
    Should Not Be    ${status}    ${missing}
    Should Be True    ${badge}
    Should Not Be True    ${empty}
    Should Be Empty    ${errors}
    Should Not Be Empty    ${items}
    Should Contain    ${title}    Swag
    Should Not Contain    ${title}    missing
    Should Start With    ${title}    Swag
    Should End With    ${title}    Labs
    Should Match    ${title}    Swag*
    Should Be Equal As Numbers    ${count}    1
    Should Be Equal As Integers    ${count}    1
    Should Match Regexp    ${title}    ^Swag
    Textfield Value Should Be    id=postal-code    10115
    Status Should Be    201
    Element Should Be Visible    id=checkout
    Element Should Not Be Visible    id=error
    Element Should Contain    id=total    32.39
    Element Text Should Be    css=.summary_total_label    Total: $32.39
    Page Should Contain    Checkout
    Page Should Contain Element    id=checkout
    Title Should Be    Swag Labs
    Location Should Be    https://www.saucedemo.com/checkout-step-two.html
    Location Should Contain    checkout
    Wait Until Element Contains    id=total    32.39
    Wait Until Page Contains    Checkout
    Fail    stop here
    Should Be Equal    ${after}    1

Cart shows a badge
    [Template]    The badge is
    1
    2

Skips when sold out
    Skip If    ${sold_out}    nothing to buy
    IF    ${maintenance}
        Skip    the shop is down
    END
    Should Be True    ${badge}

Skips always
    Skip    waiting for the new checkout
    Should Be True    ${badge}

Hidden failure
    TRY
        Should Be Equal    ${total}    10
    EXCEPT
        Log    ignored
    END

Opens a browser
    Open Browser    https://www.saucedemo.com    chrome
    Title Should Be    Swag Labs
    Close All Browsers

Uses a keyword
    Open The Shop

Passes early
    Pass Execution    nothing to check here
    Should Be Equal    ${total}    1

*** Variables ***
${total}    32.39

*** Comments ***
The sections above are what a SauceDemo suite usually has.

*** Keywords ***
Open The Shop
    Go To    https://www.saucedemo.com
    Title Should Be    Swag Labs

The badge is
    [Arguments]    ${expected}
    Should Be Equal    ${badge}    ${expected}

Badge Should Show
    [Arguments]    ${count}
    Element Text Should Be    css=.shopping_cart_badge    ${count}
    Return From Keyword    ${count}

Read The Total
    ${total}=    Get Text    css=.summary_total_label
    RETURN    ${total}
