*** Settings ***
Library    SeleniumLibrary
Resource    resources/shop.resource
Test Teardown    Close Browser

*** Test Cases ***
User reaches the shop through the shared keyword
    Open The Shop
