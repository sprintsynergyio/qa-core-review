*** Settings ***
Library    RequestsLibrary
Library    Collections

*** Variables ***
${API}    https://api.example.test

*** Keywords ***
Create Shop Session
    Create Session    shop    ${API}    verify=True

Create Order
    [Arguments]    ${sku}    ${qty}=1
    ${body}=    Create Dictionary    sku=${sku}    qty=${qty}
    ${resp}=    POST On Session    shop    /orders    json=${body}    expected_status=any
    RETURN    ${resp}

Order Should Have Status
    [Arguments]    ${resp}    ${status}
    Should Be Equal As Strings    ${resp.json()}[status]    ${status}

Response Should Be Created
    [Arguments]    ${resp}
    Status Should Be    201    ${resp}
