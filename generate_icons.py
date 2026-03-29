from PIL import Image, ImageDraw, ImageFont
import os

def create_icon(size):
    # 创建图像
    img = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)
    
    # 计算比例
    scale = size / 128
    
    # 绘制圆角矩形背景（渐变效果模拟）
    corner_radius = int(24 * scale)
    
    # 绘制紫色渐变背景
    for y in range(size):
        ratio = y / size
        r = int(102 + (118 - 102) * ratio)
        g = int(126 + (75 - 126) * ratio)
        b = int(234 + 162 * ratio)
        draw.line([(0, y), (size, y)], fill=(r, g, b, 255))
    
    # 绘制圆角裁剪
    mask = Image.new('L', (size, size), 0)
    mask_draw = ImageDraw.Draw(mask)
    mask_draw.rounded_rectangle([0, 0, size-1, size-1], radius=corner_radius, fill=255)
    img.putalpha(mask)
    
    # 绘制手机外框
    phone_x = int(36 * scale)
    phone_y = int(20 * scale)
    phone_w = int(56 * scale)
    phone_h = int(88 * scale)
    phone_radius = int(8 * scale)
    
    draw.rounded_rectangle(
        [phone_x, phone_y, phone_x + phone_w, phone_y + phone_h],
        radius=phone_radius,
        fill=(255, 255, 255, 240)
    )
    
    # 绘制屏幕
    screen_x = int(42 * scale)
    screen_y = int(32 * scale)
    screen_w = int(44 * scale)
    screen_h = int(56 * scale)
    screen_radius = int(4 * scale)
    
    draw.rounded_rectangle(
        [screen_x, screen_y, screen_x + screen_w, screen_y + screen_h],
        radius=screen_radius,
        fill=(240, 240, 240, 255)
    )
    
    # 绘制Home按钮
    button_x = int(64 * scale)
    button_y = int(100 * scale)
    button_r = int(6 * scale)
    
    draw.ellipse(
        [button_x - button_r, button_y - button_r, 
         button_x + button_r, button_y + button_r],
        fill=(102, 126, 234, 255)
    )
    
    # 绘制数字
    try:
        font_size = int(20 * scale)
        font = ImageFont.truetype("arial.ttf", font_size)
    except:
        font = ImageFont.load_default()
    
    text = "123"
    bbox = draw.textbbox((0, 0), text, font=font)
    text_w = bbox[2] - bbox[0]
    text_h = bbox[3] - bbox[1]
    
    text_x = (size - text_w) // 2
    text_y = int(60 * scale) - text_h // 2
    
    draw.text((text_x, text_y), text, font=font, fill=(102, 126, 234, 255))
    
    return img

# 生成不同尺寸的图标
sizes = [16, 48, 128]

for size in sizes:
    icon = create_icon(size)
    icon.save(f'icons/icon{size}.png', 'PNG')
    print(f'Generated icon{size}.png')

print('All icons generated successfully!')
