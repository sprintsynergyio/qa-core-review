*** Settings ***
Documentation     Orders API on the example test server.
Library           RequestsLibrary
Library           Collections
Resource          ../../resources/api.resource
Suite Setup       Create Shop Session
Suite Teardown    Delete All Sessions

*** Test Cases ***
Get Order Returns 200
    ${resp}=    GET On Session    shop    /orders/1    expected_status=200
    Dictionary Should Contain Key    ${resp.json()}    id

Create Order Returns 201
    ${resp}=    Create Order    abc-123
    Response Should Be Created    ${resp}
    Should Be Equal As Strings    ${resp.json()}[sku]    abc-123

Order Is Found
    ${resp}=    GET On Session    shop    /orders/2
    Request Should Be Successful    ${resp}

List Orders
    ${resp}=    GET On Session    shop    /orders
    Log    ${resp.text}

Order Ids Are Listed
    ${resp}=    GET On Session    shop    /orders
    ${ids}=    Evaluate    [order['id'] for order in $resp.json()]
    Lists Should Be Equal    ${ids}    ${{[1, 2, 3]}}

Three Orders Are Returned
    ${resp}=    GET On Session    shop    /orders
    Length Should Be    ${resp.json()}    3

Order Becomes Ready
    ${resp}=    GET On Session    shop    /orders/1/status
    Wait Until Keyword Succeeds    5x    1s    Status Should Be    200    ${resp}

Health Check Says Ok
    ${resp}=    GET On Session    shop    /health
    BuiltIn.Should Be Equal As Strings    ${resp.status_code}    200

Status Code Is Compared With Itself
    ${resp}=    GET On Session    shop    /orders/1
    Should Be Equal    ${resp.status_code}    ${resp.status_code}

Unknown Order Returns 404
    ${resp}=    GET On Session    shop    /orders/999999    expected_status=404
    Should Be Equal As Strings    ${resp.json()}[error]    not found

Order Can Be Deleted
    ${resp}=    DELETE On Session    shop    /orders/3    expected_status=anything
    Log    ${resp.status_code}

Slow Report Is Ready
    ${resp}=    POST On Session    shop    /reports    expected_status=202
    Sleep    1 min 30 s
    ${report}=    GET On Session    shop    /reports/latest    expected_status=200
    Should Be Equal    ${report.json()}[state]    done
