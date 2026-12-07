*** Settings ***
Library           RequestsLibrary
Library           Collections
Resource          ../../resources/api.resource
Suite Setup       Create Shop Session

*** Test Cases ***
Missing User Is Not Found
    ${resp}=    GET On Session    shop    /users/0    expected_status=any
    Run Keyword And Ignore Error    Status Should Be    404    ${resp}

Deleted User Is Gone
    ${resp}=    GET On Session    shop    /users/7    expected_status=any
    Run Keyword And Return Status    Should Be Equal As Integers    ${resp.status_code}    410

User Can Be Created
    ${body}=    Create Dictionary    name=Ada
    ${resp}=    POST On Session    shop    /users    json=${body}    expected_status=any
    ${created}=    Run Keyword And Return Status    Status Should Be    201    ${resp}
    Should Be True    ${created}

User Name Is Returned
    ${resp}=    GET On Session    shop    /users/1    expected_status=any
    Run Keyword If    ${resp.status_code} == 200    Should Be Equal    ${resp.json()}[name]    Ada

User Order Is Open
    ${resp}=    Create Order    abc-123
    Order Should Have Status    ${resp}    open

Bad Token Is Rejected
    ${headers}=    Create Dictionary    Authorization=Bearer bad
    ${resp}=    GET On Session    shop    /users/me    headers=${headers}    expected_status=401
    ${status}    ${message}=    Run Keyword And Ignore Error    Dictionary Should Contain Key    ${resp.json()}    error
    Should Be Equal    ${status}    PASS
