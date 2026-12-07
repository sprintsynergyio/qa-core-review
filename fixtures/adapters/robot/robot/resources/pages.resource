*** Settings ***
Library    SeleniumLibrary

*** Keywords ***
Start The Suite
    Open Browser    https://www.saucedemo.com    headlesschrome

Stop The Suite
    Close All Browsers
