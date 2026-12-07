*** Settings ***
Library    RequestsLibrary
Suite Setup    Create Session    shop    https://api.example.test

*** Test Cases ***
Posts a coupon with no check
    POST On Session    shop    /coupons    json={"code": "SAVE10"}
    GET On Session    shop    /coupons/SAVE10
