FROM python:3.14-alpine
WORKDIR /app
RUN adduser -D -u 1000 folio && mkdir /data && chown folio /data
COPY server.py ./
COPY dist ./dist
USER folio
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=4s --start-period=5s CMD wget -qO- http://127.0.0.1:8080/api/ok || exit 1
CMD ["python", "-I", "server.py"]
