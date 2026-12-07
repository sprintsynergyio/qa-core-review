*** Settings ***
Library    RequestsLibrary
Suite Setup    Create Session    shop    https://api.example.test
Suite Teardown    Delete All Sessions

*** Test Cases ***
Rejects an empty order body
    ${response}=    POST On Session    shop    /orders    json={}
    Status Should Be    400    ${response}
    Should Contain    ${response.text}    sku is required
