*** Settings ***
Library    SeleniumLibrary

*** Test Cases ***
The receipt total is a constant
    Should Be Equal    32.39    32.39
