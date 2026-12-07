*** Settings ***
Library           Browser
Library           RequestsLibrary
Suite Setup       Create Session    api    https://api.example.test
Suite Teardown    Run Keywords    Delete All Sessions    AND    Close Browser

*** Test Cases ***
Browser checks with every operator
    New Page    https://www.saucedemo.com
    Get Title    ==    Swag Labs
    Get Title    equal    Swag Labs
    Get Title    equals    Swag Labs
    Get Title    should be    Swag Labs
    Get Title    !=    Other
    Get Title    inequal    Other
    Get Title    should not be    Other
    Get Element Count    css=.inventory_item    <    7
    Get Element Count    css=.inventory_item    less than    7
    Get Element Count    css=.inventory_item    >    5
    Get Element Count    css=.inventory_item    greater than    5
    Get Element Count    css=.inventory_item    <=    6
    Get Element Count    css=.inventory_item    >=    6
    Get Text    text=Products    contains    Prod
    Get Text    text=Products    *=    Prod
    Get Text    text=Products    not contains    Cart
    Get Text    text=Products    ^=    Pro
    Get Text    text=Products    starts    Pro
    Get Text    text=Products    should start with    Pro
    Get Text    text=Products    $=    ucts
    Get Text    text=Products    ends    ucts
    Get Text    text=Products    should end with    ucts
    Get Text    text=Products    matches    ^Prod
    Get Text    text=Products    validate    value.startswith('P')

API checks
    ${resp}=    GET On Session    api    /orders/1    expected_status=200
    Request Should Be Successful    ${resp}
    Dictionary Should Contain Key    ${resp.json()}    id
    Length Should Be    ${resp.json()}[items]    2
    Lists Should Be Equal    ${resp.json()}[tags]    ${TAGS}
    ${all}=    GET On Session    api    /orders    expected_status=any
    ${other}=    GET On Session    api    /orders    expected_status=anything

Wrapped keywords
    Run Keyword    Should Be Equal    ${a}    ${b}
    Run Keyword And Continue On Failure    Should Be Equal    ${a}    ${b}
    Run Keyword And Return    Should Be Equal    ${a}    ${b}
    Wait Until Keyword Succeeds    3x    1s    Should Be Equal    ${a}    ${b}
    Repeat Keyword    2 times    Should Be Equal    ${a}    ${b}
    Run Keyword Unless    ${skip}    Should Be Equal    ${a}    ${b}
    Run Keyword And Return If    ${done}    Should Be Equal    ${a}    ${b}
    Run Keyword If Test Failed    Log    failed
    Run Keyword If Test Passed    Log    passed
    Run Keyword And Expect Error    *    Should Be Equal    1    2
    Run Keyword If    ${x}    Should Be Equal    ${a}    ${b}    ELSE    Log    no
    Run Keywords    Log    one    AND    Log    two

Swallowed checks
    Run Keyword And Ignore Error    Should Be Equal    ${a}    ${b}
    Run Keyword And Warn On Failure    Should Be Equal    ${a}    ${b}
    ${ok}=    Run Keyword And Return Status    Should Be Equal    ${a}    ${b}
    Should Be True    ${ok}

Sleeps in Robot time format
    Sleep    1 hour 2 minutes 3 seconds 4 milliseconds
    Sleep    1 h 2 min 3 sec 4 ms
    Sleep    1 hours 2 m 3 s 4 millisecond 5 millis
    Sleep    2 minute 1 second

Given when then
    Given the shop is open
    When the user adds an item
    Then the badge shows 1
    And the badge shows 1
    But the badge shows 1

*** Keywords ***
The shop is open
    New Page    https://www.saucedemo.com

The user adds an item
    Click    id=add-to-cart-sauce-labs-backpack

The badge shows ${count}
    Get Text    css=.shopping_cart_badge    ==    ${count}
