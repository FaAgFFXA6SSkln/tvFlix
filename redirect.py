import requests

url = "https://hoohootv1.org"

try:
    response = requests.get(
        url,
        allow_redirects=True,
        timeout=20,
        headers={
            "User-Agent": "Mozilla/5.0"
        }
    )

    print("최초 주소:", url)
    print("최종 주소:", response.url)
    print("HTTP 상태 코드:", response.status_code)
    print("리디렉션 횟수:", len(response.history))

    print("\n리디렉션 과정:")

    if response.history:
        for r in response.history:
            print(r.status_code, r.url,
                  "→", r.headers.get("Location"))
    else:
        print("HTTP 리디렉션 없음")

except requests.exceptions.RequestException as e:
    print("오류 발생:", repr(e))

input("\n종료하려면 엔터를 누르세요.")
