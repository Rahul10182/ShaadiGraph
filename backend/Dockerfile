FROM public.ecr.aws/lambda/python:3.12
COPY requirements-cloud.txt .
RUN pip install --no-cache-dir --only-binary=:all: -r requirements-cloud.txt
COPY handler.py solver.py resolutions.py ./
CMD ["handler.handler"]
