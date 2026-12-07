*** Settings ***
Library    RequestsLibrary
Suite Setup    Create Session    shop    https://api.example.test
Suite Teardown    Delete All Sessions

*** Test Cases ***
Creates an order for a backpack
    ${response}=    POST On Session    shop    /orders    json={"sku": "backpack", "qty": 1}
    Status Should Be    201    ${response}
    Should Be Equal    ${response.json()}[status]    NEW
