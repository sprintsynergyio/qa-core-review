*** Settings ***
Library    RequestsLibrary

*** Test Cases ***
Charges a saved card
    [Tags]    skip    payments
    ${response}=    POST On Session    shop    /payments    json={"card": "4111"}
    Status Should Be    201    ${response}
