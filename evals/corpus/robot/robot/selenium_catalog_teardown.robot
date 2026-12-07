*** Settings ***
Library    SeleniumLibrary
Test Setup    Open Browser    https://www.saucedemo.com    chrome
Test Teardown    Close Browser

*** Test Cases ***
The product list has the backpack
    Go To    https://www.saucedemo.com/inventory.html
    Element Should Be Visible    id=item_4_title_link
    Element Text Should Be    id=item_4_title_link    Sauce Labs Backpack
