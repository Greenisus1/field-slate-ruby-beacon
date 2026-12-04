## okay. I made a simple game
this game took a while to make with grok but works pretty nicely
### To install the basic version using vite run
```cd ~
git clone https://github.com/Greenisus1/field-slate-ruby-beacon.git
cd field-slate-ruby-beacon
```
then run 
```curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt install -y nodejs
node -v
npm install
npm run dev
```
now you should have the thing installed and working so you can view it using localhost:8080 or IP:8080 . it should work pretty good

### To play it on the 16x2 LCD
```
cd ~/field-slate-ruby-beacon
git pull
pip3 install --break-system-packages RPLCD
python3 lcd_drive.py
```
S left, D right, W faster, Q quit. The cone sits on the top row, then drops. Move off that spot before it lands.
