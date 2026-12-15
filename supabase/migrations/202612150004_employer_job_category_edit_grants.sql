
SELECT
    column_name,
    operation,
    has_column_privilege(
        'authenticated',
        'public.jobs',
        column_name,
        operation
    ) AS permission_granted
FROM (
    VALUES
        ('category', 'INSERT'),
        ('category', 'UPDATE'),
        ('qualifications', 'UPDATE'),
        ('skills', 'UPDATE'),
        ('type', 'UPDATE')
) AS required(column_name, operation)
ORDER BY operation, column_name;
