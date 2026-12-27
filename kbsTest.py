import requests

api_url = "https://cfpwwwapi.kbs.co.kr/api/v1/landing/live/channel_code/11"


try:
    response = requests.get(
        api_url,
        headers={"User-Agent": "Mozilla/5.0"},
        timeout=20
    )
    response.raise_for_status()

    data = response.json()

    print("방송명:", data["channelMaster"]["title"])
    print("채널 코드:", data["channelMaster"]["channel_code"])

    print("\n===== M3U8 스트리밍 주소 =====")

    for item in data.get("channel_item", []):
        if item.get("media_type") == "tv":
            print("채널:", item.get("channel_id"))
            print("화질:", item.get("bitrate"))
            print("주소:", item.get("service_url"))

except requests.exceptions.RequestException as e:
    print("접속 오류:", e)

except (ValueError, KeyError) as e:
    print("데이터 처리 오류:", e)

input("\n종료하려면 엔터를 누르세요.")