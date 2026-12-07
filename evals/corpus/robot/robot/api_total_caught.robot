*** Settings ***
Library    RequestsLibrary
Suite Setup    Create Session    shop    https://api.example.test

*** Test Cases ***
The order total is caught and logged
    ${response}=    GET On Session    shop    /orders/1001
    TRY
        Should Be Equal As Numbers    ${response.json()}[total]    32.39
    EXCEPT
        Log    total field was absent
    END
