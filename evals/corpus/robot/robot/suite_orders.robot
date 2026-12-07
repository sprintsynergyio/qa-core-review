*** Settings ***
Library    RequestsLibrary
Suite Setup    Create Session    shop    https://api.example.test
Suite Teardown    Delete All Sessions

*** Test Cases ***
Reads an existing order
    ${response}=    GET On Session    shop    /orders/42
    Status Should Be    200    ${response}
    Should Be Equal    ${response.json()}[sku]    backpack
Rejects a missing token
    ${response}=    GET On Session    shop    /orders/42    headers={"Authorization": ""}
    Status Should Be    401    ${response}
