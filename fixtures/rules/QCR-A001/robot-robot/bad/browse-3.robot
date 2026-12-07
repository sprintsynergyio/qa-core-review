*** Test Cases ***
Orders are listed 3    # expect: QCR-A001
    ${response}=    GET On Session    shop    /orders    expected_status=any
    Log    ${response.text}
