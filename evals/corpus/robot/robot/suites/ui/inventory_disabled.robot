*** Settings ***
Documentation    Switched off while the sort menu is redesigned.
Library          SeleniumLibrary
Resource         ../../resources/common.resource
Force Tags       inventory    robot:skip
Suite Setup      Open Shop And Log In
Suite Teardown   Close Shop

*** Test Cases ***
Inventory Sorts By Name
    Sort Products By    az
    First Price Should Be    $29.99

Inventory Sorts By Price
    Sort Products By    hilo
    First Price Should Be    $49.99

Inventory Shows Images
    Page Should Contain Image    css=img.inventory_item_img

Inventory Shows Descriptions
    Page Should Contain Element    css=.inventory_item_desc

Inventory Shows Six Buttons
    ${count}=    Get Element Count    css=.btn_inventory
    Should Be Equal As Integers    ${count}    6
