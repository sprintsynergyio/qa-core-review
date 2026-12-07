*** Settings ***
Library    RequestsLibrary
Suite Setup    Create Session    shop    https://api.example.test

*** Test Cases ***
Health waits and then checks
    Sleep    1s
    ${response}=    GET On Session    shop    /health
    Status Should Be    200    ${response}
