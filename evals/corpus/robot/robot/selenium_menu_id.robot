*** Settings ***
Library    SeleniumLibrary
Test Setup    Open Browser    https://www.saucedemo.com    chrome
Test Teardown    Close Browser

*** Test Cases ***
The menu opens from a stable id
    Click Element    id=react-burger-menu-btn
    Element Should Be Visible    id=logout_sidebar_link
    Element Text Should Be    id=logout_sidebar_link    Logout
