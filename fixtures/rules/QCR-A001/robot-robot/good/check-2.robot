*** Settings ***
Library    Browser

*** Test Cases ***
User sees the shop 2
    New Page    https://www.saucedemo.com
    Get Title    ==    Swag Labs
    ${response}=    GET On Session    shop    /orders/2    expected_status=200
