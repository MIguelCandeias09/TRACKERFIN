FROM node:18-alpine

WORKDIR /app

COPY package*.json ./

RUN npm install

COPY . .

# O Vite por defeito usa a porta 5173
EXPOSE 5173

# O "-- --host" é OBRIGATÓRIO no Docker para o Vite funcionar fora do contentor
CMD ["npm", "run", "dev", "--", "--host"]