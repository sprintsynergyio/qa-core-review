*** Settings ***
Library     SeleniumLibrary
Resource    ../resources/shop.resource

*** Test Cases ***
User can check out
    Open The Shop
    Should Be Equal    ${total}    32.39
