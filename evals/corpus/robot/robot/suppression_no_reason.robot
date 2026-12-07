*** Settings ***
Library    SeleniumLibrary

*** Test Cases ***
The banner animation is slept through
    # qa-core-review-disable-next-line QCR-W001
    Sleep    500ms
    Page Should Contain    Products
