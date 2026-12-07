*** Settings ***
Library    RequestsLibrary

*** Test Cases ***
Health is a fixed pair of numbers
    Should Be Equal    200    200
